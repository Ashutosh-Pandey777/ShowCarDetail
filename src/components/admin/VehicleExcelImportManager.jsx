import React, { useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import * as XLSX from "xlsx";
import { FileSpreadsheet, Upload, Download, Loader2, CheckCircle2, AlertTriangle, XCircle } from "lucide-react";

const norm = value => String(value ?? "").toLowerCase().replace(/\+/g, "plus").replace(/[^a-z0-9]/g, "");
const slug = value => String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const text = value => String(value ?? "").trim();
const rowsOf = sheet => XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: false });
const findHeader = (rows, required) => rows.findIndex(row => required.every(name => row.some(cell => norm(cell) === norm(name))));
const cell = (row, headers, aliases) => {
  const index = headers.findIndex(h => aliases.some(a => norm(h) === norm(a)));
  return index < 0 ? "" : row[index];
};
const moneyInRupees = value => {
  const raw = text(value).replace(/,/g, "");
  if (!raw) return 0;
  const lakh = raw.match(/([0-9]+(?:\.[0-9]+)?)\s*lakh/i);
  if (lakh) return Number(lakh[1]) * 100000;
  const number = raw.match(/[0-9]+(?:\.[0-9]+)?/);
  return number ? Number(number[0]) : 0;
};
const amountFromColumn = (value, header) => {
  const raw = text(value).replace(/,/g, "");
  if (!raw) return 0;
  if (/lakh/i.test(String(header || "")) && !/lakh/i.test(raw)) {
    const number = raw.match(/[0-9]+(?:\\.[0-9]+)?/);
    return number ? Number(number[0]) * 100000 : 0;
  }
  return moneyInRupees(raw);
};
const featureValue = value => {
  const raw = text(value);
  if (!raw) return "No";
  if (/^(yes|y|true|1|✓|✔|☑)$/i.test(raw)) return "Yes";
  if (/^(no|n|false|0|✗|✘|☒|—|-|na)$/i.test(raw)) return "No";
  return raw;
};

function readModelTitle(rows, knownBrands) {
  const first = rows.find(row => row.some(value => text(value)));
  const title = text(first?.find(value => text(value)));
  const metadata = title.match(/Brand\s*:\s*(.+?)\s*[|;]\s*Model\s*:\s*(.+)/i);
  if (metadata) return { brand: text(metadata[1]), model: text(metadata[2]).replace(/\s*-\s*All Variants.*$/i, "") };
  const clean = title.replace(/\s*-\s*All Variants.*$/i, "").replace(/\s+Variants?$/i, "").trim();
  const match = [...knownBrands].sort((a, b) => b.length - a.length).find(brand => norm(clean).startsWith(norm(brand)) && norm(clean).length > norm(brand).length);
  if (!match) return { brand: "", model: "", title };
  return { brand: match, model: clean.slice(match.length).trim(), title };
}

function parseWorkbook(buffer, knownBrands) {
  const workbook = XLSX.read(buffer, { type: "array" });
  const variantSheets = workbook.SheetNames.filter(name => /variants?$/i.test(name.trim()));
  if (!variantSheets.length) throw new Error("Workbook mein kam se kam ek '<Model Name> Variants' sheet honi chahiye.");

  const commonSheetName = workbook.SheetNames.find(name => norm(name) === "commonspecs");
  const commonRows = commonSheetName ? rowsOf(workbook.Sheets[commonSheetName]) : [];
  const commonHeaderIndex = commonRows.findIndex(row => norm(row[0]) === "item" && row.slice(1).some(Boolean));
  const commonHeaders = commonHeaderIndex >= 0 ? commonRows[commonHeaderIndex].map(text) : [];
  const commonData = commonHeaderIndex >= 0 ? commonRows.slice(commonHeaderIndex + 1).filter(row => text(row[0])) : [];

  const models = [];
  const errors = [];
  const warnings = [];
  const seenModels = new Set();

  for (const sheetName of variantSheets) {
    const rows = rowsOf(workbook.Sheets[sheetName]);
    const headerIndex = findHeader(rows, ["Variant", "Fuel", "Transmission"]);
    if (headerIndex < 0) {
      errors.push(sheetName + ": Variant, Fuel aur Transmission headers nahi mile.");
      continue;
    }
    const identity = readModelTitle(rows, knownBrands);
    if (!identity.brand || !identity.model) {
      errors.push(sheetName + ": Brand/Model identify nahi hua. Sheet ke first cell mein 'Brand: Brand Name | Model: Model Name - All Variants' likhein, ya Brand Manager mein brand add karke title 'Brand Name Model Name - All Variants' rakhein.");
      continue;
    }
    const modelKey = norm(identity.brand) + "|" + norm(identity.model);
    if (seenModels.has(modelKey)) {
      errors.push(identity.brand + " " + identity.model + ": duplicate Variants sheet.");
      continue;
    }
    seenModels.add(modelKey);

    const headers = rows[headerIndex].map(text);
    const rawVariantRows = rows.slice(headerIndex + 1).filter(row => row.some(value => text(value)));
    const variants = [];
    const seenVariants = new Set();
    for (let i = 0; i < rawVariantRows.length; i++) {
      const row = rawVariantRows[i];
      const name = text(cell(row, headers, ["Variant", "Variant Name"]));
      if (!name) continue;
      if (seenVariants.has(norm(name))) {
        errors.push(identity.brand + " " + identity.model + ": duplicate variant '" + name + "'.");
        continue;
      }
      seenVariants.add(norm(name));
      const fuel = text(cell(row, headers, ["Fuel", "Fuel Type"]));
      const transmission = text(cell(row, headers, ["Transmission"]));
      if (!fuel || !transmission) errors.push(identity.brand + " " + identity.model + " / " + name + ": Fuel aur Transmission required hain.");
      const onRoadHeader = headers.find(h => ["On-road price, New Delhi (Rs lakh)", "On-road Price (Rs lakh)", "On-road Price"].some(a => norm(h) === norm(a))) || "";
      const exShowroomHeader = headers.find(h => ["Ex-showroom price (Rs lakh)", "Ex-showroom Price", "Price"].some(a => norm(h) === norm(a))) || "";
      const onRoadRaw = onRoadHeader ? row[headers.indexOf(onRoadHeader)] : "";
      const exShowroomRaw = exShowroomHeader ? row[headers.indexOf(exShowroomHeader)] : "";
      const explicitPriceHeader = headers.some(h => /ex.?showroom/i.test(h) || norm(h) === "price");
      const variant = {
        name,
        fuel_type: fuel,
        transmission,
        mileage: text(cell(row, headers, ["Mileage (ARAI)", "Mileage"])),
        power: text(cell(row, headers, ["Power (bhp)", "Power"])),
        engine: text(cell(row, headers, ["Engine", "Engine Capacity"])),
        torque: text(cell(row, headers, ["Torque", "Torque (Nm)"])),
        price: explicitPriceHeader ? amountFromColumn(exShowroomRaw, exShowroomHeader) : 0,
        on_road_price: amountFromColumn(onRoadRaw, onRoadHeader),
        on_road_price_label: onRoadRaw ? text(onRoadRaw) + (/[a-z]/i.test(text(onRoadRaw)) ? "" : " lakh") : "",
        colors: [],
        specifications: []
      };
      variants.push(variant);
    }
    if (!variants.length) {
      errors.push(identity.brand + " " + identity.model + ": koi valid variant row nahi mila.");
      continue;
    }

    const commonColumn = commonHeaders.findIndex((header, index) => index > 0 && norm(header) === norm(identity.model));
    const commonSpecs = commonColumn >= 0 ? commonData.map(row => ({ label: text(row[0]), value: text(row[commonColumn]) })).filter(item => item.label && item.value && norm(item.label) !== "photos") : [];
    if (commonHeaderIndex >= 0 && commonColumn < 0) warnings.push(identity.brand + " " + identity.model + ": Common Specs sheet mein is model ka exact column nahi mila.");

    const featureSheetName = workbook.SheetNames.find(name => /features?$/i.test(name.trim()) && norm(name).includes(norm(identity.model)));
    let featureColumns = [];
    let featureRows = [];
    let featureSourceNotes = [];
    let petrolCngOnlyFeatures = false;
    if (featureSheetName) {
      const featureMatrix = rowsOf(workbook.Sheets[featureSheetName]);
      const featureHeaderIndex = findHeader(featureMatrix, ["Category", "Feature"]);
      if (featureHeaderIndex >= 0) {
        featureColumns = featureMatrix[featureHeaderIndex].map(text);
        featureRows = featureMatrix.slice(featureHeaderIndex + 1);
        featureSourceNotes = featureMatrix.slice(0, featureHeaderIndex).flat().map(text).filter(Boolean);
        petrolCngOnlyFeatures = featureSourceNotes.some(note => /petrol\s*\/\s*cng trims only/i.test(note));
      } else warnings.push(identity.brand + " " + identity.model + ": Features sheet ka Category/Feature header nahi mila.");
    } else warnings.push(identity.brand + " " + identity.model + ": Features sheet nahi mili; specifications import hongi, features nahi.");

    const featureTrimColumns = featureColumns.map((name, index) => ({ name, index })).filter(item => item.index >= 2 && item.name);
    const hasExcludedHybridVariants = petrolCngOnlyFeatures && variants.some(variant => /strong\s*hybrid/i.test(variant.fuel_type));
    if (hasExcludedHybridVariants) warnings.push(identity.brand + " " + identity.model + ": source feature sheet petrol/CNG trims ko cover karti hai; Strong Hybrid variants ke features is sheet se import nahi honge. Variants aur common specifications import hongi.");
    for (const variant of variants) {
      const hybridExcluded = petrolCngOnlyFeatures && /strong\s*hybrid/i.test(variant.fuel_type);
      const matchedTrim = hybridExcluded ? null : featureTrimColumns
        .filter(item => norm(variant.name).startsWith(norm(item.name)))
        .sort((a, b) => norm(b.name).length - norm(a.name).length)[0];
      const specs = [];
      if (commonSpecs.length) specs.push({ section: "Engine & General Specs", items: commonSpecs.map(item => ({ label: item.label, value: item.value })) });
      if (matchedTrim) {
        let currentCategory = "Features";
        const grouped = new Map();
        for (const row of featureRows) {
          const category = text(row[0]);
          const feature = text(row[1]);
          if (category && !feature) { currentCategory = category; continue; }
          if (!feature) continue;
          if (category) currentCategory = category;
          if (!grouped.has(currentCategory)) grouped.set(currentCategory, []);
          grouped.get(currentCategory).push({ label: feature, value: featureValue(row[matchedTrim.index]) });
        }
        for (const [section, items] of grouped) specs.push({ section, items });
      } else if (!hybridExcluded && featureRows.length) {
        warnings.push(identity.brand + " " + identity.model + " / " + variant.name + ": Features sheet mein matching trim column nahi mila; features attach nahi kiye.");
      }
      variant.specifications = specs;
    }

    const bodyType = commonSpecs.find(item => norm(item.label) === "bodytype")?.value || "";
    const startingPrice = commonSpecs.find(item => /ex.?showroom starting price/i.test(item.label))?.value || "";
    const sourceNotes = [
      ...rows.slice(0, headerIndex).map(row => text(row.find(value => text(value)))).filter(Boolean),
      ...commonRows.slice(0, Math.max(0, commonHeaderIndex)).map(row => text(row.find(value => text(value)))).filter(Boolean),
      ...featureSourceNotes
    ];
    models.push({
      brand: identity.brand,
      name: identity.model,
      brand_slug: slug(identity.brand),
      body_type: bodyType || "SUV",
      condition: "New",
      fuel_type: variants[0]?.fuel_type || "",
      transmission: variants[0]?.transmission || "",
      price: moneyInRupees(startingPrice),
      variants,
      common_specifications: commonSpecs,
      data_source_notes: sourceNotes,
      import_source: "Admin Excel bulk import"
    });
  }
  if (errors.length) {
    const error = new Error("Excel validation mein " + errors.length + " issue(s) mile. Data save nahi kiya gaya.");
    error.details = errors;
    error.warnings = warnings;
    throw error;
  }
  if (!models.length) throw new Error("Workbook se koi car model parse nahi hua.");
  return { models, warnings };
}

function downloadTemplate() {
  const wb = XLSX.utils.book_new();
  const common = [
    ["Engine & general specifications - source note"],
    ["Sirf verified values fill karein. Unknown values blank chhodein; guess na karein."],
    [],
    ["Item", "Model Name 1", "Model Name 2"],
    ["Body type", "SUV", ""],
    ["Engine capacity", "", ""],
    ["Seating", "", ""]
  ];
  const variants = [
    ["Brand: Brand Name | Model: Model Name - All Variants"],
    ["Source: Official brochure / trusted reference. Prices ke source aur date mention karein."],
    [],
    ["#", "Variant", "Fuel", "Transmission", "Power (bhp)", "Mileage (ARAI)", "On-road price, New Delhi (Rs lakh)", "Panoramic sunroof", "Dual-tone"],
    [1, "Variant name exactly as published", "Petrol", "Manual", "", "", "", "No", "No"]
  ];
  const features = [
    ["Brand Name Model Name - Features by Trim"],
    ["Source: Add the source name and note what trims this matrix covers."],
    [],
    ["Category", "Feature", "Trim 1", "Trim 2"],
    ["Safety", "", "", ""],
    ["", "6 airbags", "Yes", "No"]
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(common), "Common Specs");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(variants), "Model Name Variants");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(features), "Model Name Features");
  XLSX.writeFile(wb, "VahanHub-Multi-Brand-Car-Import-Template.xlsx");
}

export default function VehicleExcelImportManager() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [errors, setErrors] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState("");

  const reset = () => { setPreview(null); setErrors([]); setWarnings([]); setResult(""); };

  const inspectFile = async selectedFile => {
    setFile(selectedFile);
    reset();
    if (!selectedFile) return;
    setLoading(true);
    try {
      const [brands, cars] = await Promise.all([
        base44.entities.Brand.list("-created_date", 500),
        base44.entities.Car.list("-created_date", 500)
      ]);
      const knownBrands = new Set([
        ...(Array.isArray(brands) ? brands.map(item => item.name) : []),
        ...(Array.isArray(cars) ? cars.map(item => item.brand) : [])
      ].map(text).filter(Boolean));
      const parsed = parseWorkbook(await selectedFile.arrayBuffer(), knownBrands);
      setPreview({ ...parsed, existingCars: Array.isArray(cars) ? cars : [] });
      setWarnings(parsed.warnings);
    } catch (error) {
      setErrors([...(error.details || [error.message || "Excel file read nahi ho payi."]),]);
      setWarnings(error.warnings || []);
    } finally { setLoading(false); }
  };

  const summary = useMemo(() => {
    if (!preview) return null;
    return {
      models: preview.models.length,
      variants: preview.models.reduce((total, model) => total + model.variants.length, 0),
      features: preview.models.reduce((total, model) => total + model.variants.reduce((count, variant) => count + variant.specifications.reduce((sum, section) => sum + section.items.length, 0), 0), 0)
    };
  }, [preview]);

  const importData = async () => {
    if (!preview || errors.length) return;
    if (!window.confirm("Preview ke " + preview.models.length + " car model(s) ko Admin mein import/update karein? Existing unmatched variants aur images preserve rahenge.")) return;
    setSaving(true);
    setResult("");
    setErrors([]);
    try {
      let created = 0;
      let updated = 0;
      for (const model of preview.models) {
        const existing = preview.existingCars.find(car => norm(car.brand) === norm(model.brand) && norm(car.name) === norm(model.name));
        const oldVariants = Array.isArray(existing?.variants) ? existing.variants : [];
        const mergedVariants = [...oldVariants];
        for (const incoming of model.variants) {
          const index = mergedVariants.findIndex(item => norm(item.name) === norm(incoming.name));
          if (index >= 0) {
            const old = mergedVariants[index];
            mergedVariants[index] = {
              ...old,
              ...incoming,
              specifications: [
                ...(incoming.specifications || []),
                ...(old.specifications || []).filter(oldSection =>
                  !(incoming.specifications || []).some(newSection => norm(newSection.section) === norm(oldSection.section))
                )
              ],
              price: incoming.price || old.price || 0,
              on_road_price: incoming.on_road_price || old.on_road_price || 0,
              colors: incoming.colors?.length ? incoming.colors : (old.colors || []),
              image_url: incoming.image_url || old.image_url || ""
            };
          } else mergedVariants.push(incoming);
        }
        const payload = {
          ...model,
          ...(existing || {}),
          brand: model.brand,
          name: model.name,
          brand_slug: existing?.brand_slug || model.brand_slug,
          body_type: model.body_type || existing?.body_type || "SUV",
          condition: existing?.condition || "New",
          price: model.price || existing?.price || 0,
          fuel_type: model.fuel_type || existing?.fuel_type || "",
          transmission: model.transmission || existing?.transmission || "",
          variants: mergedVariants,
          common_specifications: model.common_specifications,
          data_source_notes: model.data_source_notes,
          import_source: model.import_source,
          import_file_name: file?.name || "",
          imported_at: new Date().toISOString()
        };
        delete payload.id;
        delete payload.created_date;
        delete payload.updated_date;
        if (existing?.id) {
          await base44.entities.Car.update(existing.id, payload);
          updated++;
        } else {
          await base44.entities.Car.create(payload);
          created++;
        }
      }
      setResult("Import complete: " + created + " new model(s), " + updated + " updated model(s). Existing unmatched variants, images aur colours preserve kiye gaye.");
      const refreshed = await base44.entities.Car.list("-created_date", 500);
      setPreview(current => current ? { ...current, existingCars: Array.isArray(refreshed) ? refreshed : [] } : current);
    } catch (error) {
      setErrors([error.message || "Import save nahi ho saka."]);
    } finally { setSaving(false); }
  };

  return <div className="space-y-5">
    <div>
      <h2 className="text-xl font-semibold">Bulk Car Data Excel Import</h2>
      <p className="mt-1 text-sm text-muted-foreground">Ek workbook mein multiple brands aur multiple car models upload karein. Pehle validation aur preview hoga; confirmation ke bina database mein kuch save nahi hoga.</p>
    </div>

    <div className="grid gap-3 md:grid-cols-2">
      <div className="rounded-xl border border-hairline bg-card p-4">
        <div className="flex items-center gap-2 font-semibold"><FileSpreadsheet className="h-5 w-5 text-primary"/> Excel format</div>
        <p className="mt-2 text-sm text-muted-foreground">Aapki current workbook ka format supported hai: Common Specs, har model ki Variants sheet aur optional Features sheet.</p>
        <button onClick={downloadTemplate} className="btn-ghost mt-3 inline-flex items-center gap-2 px-3 py-2 text-xs"><Download className="h-4 w-4"/> Download Excel Template</button>
      </div>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-hairline bg-card p-5 text-center hover:border-primary">
        {loading ? <Loader2 className="h-7 w-7 animate-spin text-primary"/> : <Upload className="h-7 w-7 text-primary"/>}
        <span className="mt-2 text-sm font-semibold">{loading ? "Excel validate ho rahi hai..." : file ? file.name : "Choose Excel workbook"}</span>
        <span className="mt-1 text-xs text-muted-foreground">.xlsx / .xls · Multiple car models in one file</span>
        <input type="file" accept=".xlsx,.xls" className="hidden" disabled={loading || saving} onChange={event => { inspectFile(event.target.files?.[0]); event.target.value = ""; }}/>
      </label>
    </div>

    <div className="rounded-xl border border-hairline bg-card p-4">
      <h3 className="font-semibold">Data safety rules</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Brand name existing Brand Manager / car records se exact match hona chahiye. Unknown brand par import block hoga.</li>
        <li>Model aur variant names workbook se exactly read honge; duplicate model/variant rows par validation fail hogi.</li>
        <li>Blank specification values blank hi rahengi; importer koi technical value guess nahi karega.</li>
        <li>Feature matrix mein Yes/No aur ✓/✗ convert honge; blank feature cells No treat honge.</li>
        <li>On-road price ko ex-showroom price nahi banaya jayega. On-road amount separate field mein save hoga.</li>
        <li>Existing unmatched variants, vehicle images, gallery aur colours preserve rahenge. Import Brezza ko tabhi touch karega jab workbook mein uska exact Brand + Model ho.</li>
      </ul>
    </div>

    {errors.length > 0 && <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800"><div className="mb-2 flex items-center gap-2 font-semibold"><XCircle className="h-4 w-4"/> Validation / Import errors</div><ul className="list-disc space-y-1 pl-5">{errors.map((error, index) => <li key={index}>{error}</li>)}</ul></div>}
    {warnings.length > 0 && <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"><div className="mb-2 flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4"/> Review warnings</div><ul className="list-disc space-y-1 pl-5">{warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></div>}
    {result && <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 className="mr-2 inline h-4 w-4"/>{result}</div>}

    {preview && <div className="space-y-3 rounded-xl border border-hairline bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="font-semibold">Import Preview</h3><p className="text-xs text-muted-foreground">Abhi tak database mein save nahi hua hai.</p></div>
        <div className="flex gap-4 text-sm"><span><b>{summary.models}</b> models</span><span><b>{summary.variants}</b> variants</span><span><b>{summary.features}</b> specification/feature rows</span></div>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm"><thead><tr className="border-b border-hairline text-left text-xs uppercase text-muted-foreground"><th className="py-2 pr-3">Brand</th><th className="py-2 pr-3">Model</th><th className="py-2 pr-3">Variants</th><th className="py-2 pr-3">Features / Specs</th><th className="py-2">Action</th></tr></thead><tbody>{preview.models.map(model => {const exists=preview.existingCars.some(car=>norm(car.brand)===norm(model.brand)&&norm(car.name)===norm(model.name));return <tr key={model.brand+"-"+model.name} className="border-b border-hairline/70"><td className="py-3 pr-3">{model.brand}</td><td className="py-3 pr-3 font-medium">{model.name}</td><td className="py-3 pr-3">{model.variants.length}</td><td className="py-3 pr-3">{model.variants.reduce((sum,v)=>sum+v.specifications.reduce((n,s)=>n+s.items.length,0),0)}</td><td className="py-3">{exists?"Update existing":"Create new"}</td></tr>;})}</tbody></table></div>
      <div className="flex flex-wrap justify-end gap-2"><button onClick={reset} disabled={saving} className="btn-ghost px-4 py-2 text-xs">Clear preview</button><button onClick={importData} disabled={saving || loading || errors.length>0} className="btn-showcardetail inline-flex items-center gap-2 px-4 py-2 text-xs">{saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Upload className="h-4 w-4"/>}{saving?"Importing...":"Confirm & Import to Admin"}</button></div>
    </div>}
  </div>;
}
