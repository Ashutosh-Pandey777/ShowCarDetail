import React, { useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import * as XLSX from "xlsx";
import { FileSpreadsheet, Upload, Loader2, CheckCircle2, AlertTriangle, XCircle, Image as ImageIcon, Link2 } from "lucide-react";

const norm = value => String(value ?? "").toLowerCase().replace(/\+/g, "plus").replace(/[^a-z0-9]/g, "");
const slug = value => String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const text = value => String(value ?? "").trim();
const unique = values => [...new Set((values || []).map(text).filter(Boolean))];
const rowsOf = sheet => {
  const usedRange = XLSX.utils.decode_range(sheet["!ref"] || "A1");
  const rows = [];
  // Read from absolute column A so a blank leading column never shifts column B.
  for (let rowIndex = 0; rowIndex <= usedRange.e.r; rowIndex++) {
    const row = [];
    for (let columnIndex = 0; columnIndex <= usedRange.e.c; columnIndex++) {
      const address = XLSX.utils.encode_cell({ r: rowIndex, c: columnIndex });
      const cell = sheet[address];
      row.push(cell ? (cell.w ?? cell.v ?? "") : "");
    }
    rows.push(row);
  }
  return rows;
};

function cellValue(sheet, rowIndex, columnIndex) {
  const address = XLSX.utils.encode_cell({ r: rowIndex, c: columnIndex });
  const cell = sheet[address];
  if (!cell) return "";
  if (cell.v !== undefined && cell.v !== null && text(cell.v)) return text(cell.v);
  if (cell.f) {
    const match = String(cell.f).match(/IMAGE\(\s*"([^"]+)"/i);
    if (match) return match[1];
  }
  return "";
}

function cellUrl(sheet, rowIndex, columnIndex) {
  const address = XLSX.utils.encode_cell({ r: rowIndex, c: columnIndex });
  const cell = sheet[address];
  if (!cell) return "";
  const target = cell.l?.Target || cell.l?.target || "";
  if (target) return text(target);
  const value = cellValue(sheet, rowIndex, columnIndex);
  if (/^https?:\/\//i.test(value)) return value;
  const formula = String(cell.f || cell.v || "");
  const match = formula.match(/IMAGE\(\s*"([^"]+)"/i);
  return match ? match[1] : "";
}

function moneyInRupees(value) {
  const raw = text(value).replace(/,/g, "");
  if (!raw) return 0;
  const lakh = raw.match(/([\d]+(?:\.[\d]+)?)\s*lakh/i);
  if (lakh) return Math.round(Number(lakh[1]) * 100000);
  const number = raw.match(/[\d]+(?:\.[\d]+)?/);
  return number ? Math.round(Number(number[0])) : 0;
}

const cleanSpecLabel = value => text(value).replace(/\s*\(\s*know\s*more\s*\)\s*/ig, "").trim();

function bodyTypeFromDescription(description) {
  const value = text(description);
  const types = [
    ["Compact SUV", /compact\s+suv/i],
    ["SUV", /\bsuv\b|sport utility vehicle/i],
    ["Hatchback", /\bhatchback\b/i],
    ["Compact Sedan", /compact\s+sedan/i],
    ["Sedan", /\bsedan\b/i],
    ["MUV", /\bmuv\b|multi.?utility vehicle/i],
    ["Coupe", /\bcoupe\b/i],
    ["Convertible", /\bconvertible\b/i],
    ["Pickup", /\bpick.?up\b/i],
    ["Minivan", /\bminivan\b/i]
  ];
  return types.find(([, pattern]) => pattern.test(value))?.[0] || "";
}

function addSpec(sections, sectionName, label, value) {
  const cleanValue = text(value);
  const cleanLabel = cleanSpecLabel(label);
  if (!cleanValue || !cleanLabel) return;
  let section = sections.find(item => norm(item.section) === norm(sectionName));
  if (!section) {
    section = { section: sectionName || "Specifications", items: [] };
    sections.push(section);
  }
  const existing = section.items.find(item => norm(item.label) === norm(cleanLabel));
  if (existing) existing.value = cleanValue;
  else section.items.push({ label: cleanLabel, value: cleanValue });
}

function findLabelRow(rows, label, start = 0) {
  const target = norm(label);
  return rows.findIndex((row, index) => index >= start && norm(row[1]) === target);
}

function parseComparisonWorkbook(buffer, knownBrands) {
  const workbook = XLSX.read(buffer, { type: "array", cellFormula: true, cellText: true });
  const sheetName = workbook.SheetNames.find(name => {
    const rows = rowsOf(workbook.Sheets[name]);
    return rows.some(row => norm(row[1]) === "keyhighlights");
  });
  if (!sheetName) {
    throw new Error("Yeh original comparison Excel format nahi lag raha. Sheet mein column B par 'Key Highlights' aur uske right side variant names hone chahiye.");
  }

  const sheet = workbook.Sheets[sheetName];
  const rows = rowsOf(sheet);
  const headerIndex = findLabelRow(rows, "Key Highlights");
  const header = rows[headerIndex] || [];
  const variantColumns = [];
  for (let columnIndex = 2; columnIndex < header.length; columnIndex++) {
    const fullName = text(header[columnIndex]);
    if (fullName) variantColumns.push({ columnIndex, fullName });
  }
  if (!variantColumns.length) throw new Error("Key Highlights ke baad koi variant column nahi mila.");

  const overviewRow = rows.find(row => /all variants comparison overview/i.test(text(row[1])));
  const title = text(overviewRow?.[1]);
  const titleBase = title.replace(/all variants comparison overview/i, "").trim();
  const brands = [...(knownBrands || [])].map(text).filter(Boolean).sort((a, b) => b.length - a.length);
  const brand = brands.find(name => norm(titleBase).startsWith(norm(name)));
  if (!brand) {
    throw new Error("Excel se brand identify nahi hua. Brand Manager mein brand add karein. Excel title: " + (title || "not found"));
  }
  const modelName = titleBase.slice(brand.length).trim();
  if (!modelName) throw new Error("Excel title se car model name identify nahi hua.");

  const priceRow = findLabelRow(rows, "Price", headerIndex + 1);
  const engineRow = findLabelRow(rows, "Engine Capacity", headerIndex + 1);
  const powerRow = findLabelRow(rows, "Power", headerIndex + 1);
  const transmissionRow = findLabelRow(rows, "Transmission", headerIndex + 1);
  const fuelRow = findLabelRow(rows, "Fuel Type", headerIndex + 1);
  const brochureRow = findLabelRow(rows, "Brochure");
  // Description is in column A on this workbook (unlike most labels in column B).
  const descriptionRow = rows.findIndex(row => norm(row[0]) === "description" || norm(row[1]) === "description");
  const introDescription = text(rows[2]?.[1]);
  const colourRow = findLabelRow(rows, "Colours");
  const reviewsRow = findLabelRow(rows, "User Reviews");
  const imageSectionRow = findLabelRow(rows, "Images");

  const imageRows = [];
  if (imageSectionRow >= 0) {
    for (let r = imageSectionRow + 1; r < rows.length; r++) {
      const label = text(rows[r]?.[1]);
      if (!label) continue;
      if (!/^car image$|^image link/i.test(label)) {
        if (r > imageSectionRow + 1) break;
        continue;
      }
      imageRows.push({ rowIndex: r, label });
    }
  }

  const variants = [];
  const allPrices = [];
  for (const variantColumn of variantColumns) {
    const { columnIndex, fullName } = variantColumn;
    const escapedModelName = modelName.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
    const name = fullName.replace(new RegExp("^" + escapedModelName + "\\s+", "i"), "").trim() || fullName;
    const price = priceRow >= 0 ? moneyInRupees(rows[priceRow]?.[columnIndex]) : 0;
    if (price > 0) allPrices.push(price);

    const fuelType = fuelRow >= 0 ? text(rows[fuelRow]?.[columnIndex]) : "";
    const transmission = transmissionRow >= 0 ? text(rows[transmissionRow]?.[columnIndex]) : "";
    const engine = engineRow >= 0 ? text(rows[engineRow]?.[columnIndex]) : "";
    const power = powerRow >= 0 ? text(rows[powerRow]?.[columnIndex]) : "";
    const specifications = [];
    let currentSection = "Specifications";

    for (let r = headerIndex + 1; r < (brochureRow >= 0 ? brochureRow : rows.length); r++) {
      const label = cleanSpecLabel(rows[r]?.[1]);
      if (!label) continue;
      const value = text(rows[r]?.[columnIndex]);
      if (!value) {
        if (norm(label) !== "specifications") currentSection = label;
        continue;
      }
      if (["price", "enginecapacity", "power", "transmission", "fueltype"].includes(norm(label))) continue;
      if (norm(label) === "viewcolourimages" || norm(label) === "downloadbrochure") continue;
      addSpec(specifications, currentSection, label, value);
    }

    const colors = [];
    const colorImages = {};
    if (colourRow >= 0) {
      const colourEnd = reviewsRow > colourRow ? reviewsRow : (imageSectionRow > colourRow ? imageSectionRow : rows.length);
      for (let r = colourRow + 1; r < colourEnd; r++) {
        const rawValue = cellValue(sheet, r, columnIndex);
        const value = text(rawValue || rows[r]?.[columnIndex]);
        const colorName = value.split(/\r?\n/)[0].trim();
        if (!colorName || /view colour images/i.test(colorName) || /^https?:\/\//i.test(colorName)) continue;
        colors.push(colorName);
        const colorImageUrl = cellUrl(sheet, r, columnIndex);
        if (colorImageUrl) colorImages[colorName] = colorImageUrl;
      }
    }
    const description = descriptionRow >= 0 ? text(rows[descriptionRow]?.[columnIndex]) : "";

    const imageLinks = {};
    for (const imageRow of imageRows) {
      const key = imageRow.label.replace(/^Image Link\s*/i, "").replace(/^Car Image$/i, "Primary").replace(/[()]/g, "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
      const url = cellUrl(sheet, imageRow.rowIndex, columnIndex);
      if (url) imageLinks[key || "primary"] = url;
    }
    const gallery = unique(Object.values(imageLinks));
    const imageUrl = imageLinks.front_left || imageLinks.primary || gallery[0] || "";
    const brochureUrl = brochureRow >= 0
      ? cellUrl(sheet, brochureRow + 1, columnIndex) || cellUrl(sheet, brochureRow + 2, columnIndex)
      : "";
    let colorReferenceUrl = "";
    if (colourRow >= 0) {
      for (let r = colourRow + 1; r < (reviewsRow > colourRow ? reviewsRow : rows.length); r++) {
        if (/view colour images/i.test(text(rows[r]?.[columnIndex]))) {
          colorReferenceUrl = cellUrl(sheet, r, columnIndex);
          if (colorReferenceUrl) break;
        }
      }
    }

    const specItems = specifications.flatMap(section => section.items);
    const findSpec = pattern => specItems.find(item => pattern.test(item.label));
    const mileageItem = findSpec(/^mileage/i);
    const torqueItem = findSpec(/max torque|^torque/i);
    const seatingItem = findSpec(/seating capacity|^seating/i);
    const bootSpaceItem = findSpec(/boot space|luggage capacity/i);
    const safetyRatingItem = findSpec(/safety rating|global ncap|bharat ncap/i);
    const launchYearItem = findSpec(/launch year|model year/i);
    const rangeItem = findSpec(/driving range|^range/i);
    const importantCommonItems = specItems.filter(item =>
      /ground clearance|wheelbase|fuel tank capacity|dimensions|length|width|height|turning radius|kerb weight|gross weight/i.test(item.label)
    );
    variants.push({
      name,
      is_visible: true,
      price,
      fuel_type: fuelType,
      transmission,
      mileage: mileageItem?.value || "",
      engine,
      power,
      torque: torqueItem?.value || "",
      seating: seatingItem?.value || "",
      boot_space: bootSpaceItem?.value || "",
      safety_rating: safetyRatingItem?.value || "",
      launch_year: launchYearItem?.value || "",
      range_km: rangeItem?.value || "",
      colors: unique(colors),
      color_images: colorImages,
      description,
      specifications,
      image_url: imageUrl,
      gallery,
      image_links: imageLinks,
      brochure_url: brochureUrl,
      color_reference_url: colorReferenceUrl
    });
  }

  if (!variants.length) throw new Error("Excel se valid variants parse nahi hue.");
  if (variants.some(variant => !variant.name)) throw new Error("Kisi variant ka name blank hai.");
  const minimumPrice = allPrices.length ? Math.min(...allPrices) : 0;
  const maximumPrice = allPrices.length ? Math.max(...allPrices) : 0;
  const firstVariant = variants[0];
  const commonValue = field => variants.map(variant => text(variant[field])).find(Boolean) || "";
  const allGallery = unique(variants.flatMap(variant => variant.gallery));
  const allImageLinks = variants.reduce((result, variant) => ({ ...result, ...variant.image_links }), {});
  const allColorImages = variants.reduce((result, variant) => ({ ...result, ...variant.color_images }), {});
  const brochureUrl = variants.map(variant => variant.brochure_url).find(Boolean) || "";
  const colorReferenceUrl = variants.map(variant => variant.color_reference_url).find(Boolean) || "";
  const description = introDescription || variants.map(variant => variant.description).find(Boolean) || "";
  // Keep model-level common data aligned with the Cars tab fields.
  // Only a small set of useful shared technical specs goes into Common Specifications;
  // full specification lists remain variant-specific under each variant.
  const modelSpecifications = [];
  for (const item of firstVariant.specifications.flatMap(section => section.items)) {
    if (/ground clearance|wheelbase|fuel tank capacity|dimensions|length|width|height|turning radius|kerb weight|gross weight/i.test(item.label)) {
      addSpec(modelSpecifications, "Key Specifications", item.label, item.value);
    }
  }

  const model = {
    brand,
    name: modelName,
    brand_slug: slug(brand),
    condition: "New",
    body_type: bodyTypeFromDescription(description),
    description,
    price: minimumPrice,
    max_price: maximumPrice,
    price_range_label: minimumPrice && maximumPrice
      ? "₹" + (minimumPrice / 100000).toFixed(2) + " Lakh – ₹" + (maximumPrice / 100000).toFixed(2) + " Lakh"
      : "",
    fuel_type: unique(variants.map(variant => variant.fuel_type)).join(", "),
    transmission: unique(variants.map(variant => variant.transmission)).join(", "),
    engine: commonValue("engine"),
    power: commonValue("power"),
    mileage: commonValue("mileage"),
    torque: commonValue("torque"),
    seating: commonValue("seating"),
    boot_space: commonValue("boot_space"),
    safety_rating: commonValue("safety_rating"),
    launch_year: commonValue("launch_year"),
    range_km: commonValue("range_km"),
    image_url: firstVariant.image_url || allGallery[0] || "",
    gallery: allGallery,
    image_links: allImageLinks,
    color_images: allColorImages,
    brochure_url: brochureUrl,
    color_reference_url: colorReferenceUrl,
    colors: unique(variants.flatMap(variant => variant.colors)),
    variants,
    model_specifications: modelSpecifications,
    import_source: "Original comparison Excel format"
  };

  return {
    models: [model],
    warnings: [
      "Excel mein " + variants.length + " variants aur " + variants.reduce((total, variant) => total + variant.specifications.reduce((sum, section) => sum + section.items.length, 0), 0) + " variant specification values detect hue.",
      "Image links ko model cover, gallery aur image_links mein map kiya gaya hai.",
      Object.keys(allColorImages).length + " colour-wise image URLs, " + variants.filter(variant => variant.description).length + " variant descriptions aur " + (description ? "model description" : "no model description") + " detect hue.",
      "Excel mein on-road price nahi mila; sirf source ka ex-showroom variant price import hoga."
    ]
  };
}

function mergeSections(incoming = [], existing = []) {
  const result = (incoming || []).map(section => ({
    ...section,
    items: (section.items || []).map(item => ({ ...item, label: cleanSpecLabel(item.label) }))
  }));
  for (const oldSection of existing || []) {
    const target = result.find(section => norm(section.section) === norm(oldSection.section));
    if (!target) {
      result.push(oldSection);
      continue;
    }
    for (const oldItem of oldSection.items || []) {
      const label = cleanSpecLabel(oldItem.label);
      const match = target.items.find(item => norm(item.label) === norm(label));
      if (!match) target.items.push({ ...oldItem, label });
      // If a label exists in both files, the incoming Excel value wins.
    }
  }
  return result;
}

function variantKey(value, modelName) {
  let key = norm(value);
  const model = norm(modelName);
  if (model && key.startsWith(model)) key = key.slice(model.length);
  return key;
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
      const parsed = parseComparisonWorkbook(await selectedFile.arrayBuffer(), knownBrands);
      setPreview({ ...parsed, existingCars: Array.isArray(cars) ? cars : [] });
      setWarnings(parsed.warnings);
    } catch (error) {
      setErrors([error.message || "Excel file read nahi ho payi."]);
      setWarnings([]);
    } finally { setLoading(false); }
  };

  const summary = useMemo(() => {
    if (!preview) return null;
    const model = preview.models[0];
    return {
      models: preview.models.length,
      variants: preview.models.reduce((total, item) => total + item.variants.length, 0),
      specifications: preview.models.reduce((total, item) => total + item.variants.reduce((count, variant) => count + variant.specifications.reduce((sum, section) => sum + section.items.length, 0), 0), 0),
      images: model?.gallery?.length || 0,
      colorImages: Object.keys(model?.color_images || {}).length,
      hasDescription: Boolean(model?.description)
    };
  }, [preview]);

  const importData = async () => {
    if (!preview || errors.length) return;
    if (!window.confirm("Excel preview ke " + preview.models.length + " model ko Admin mein import/update karein? Existing unmatched variants aur visibility settings preserve rahengi.")) return;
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
          const index = mergedVariants.findIndex(item => variantKey(item.name, model.name) === variantKey(incoming.name, model.name));
          if (index >= 0) {
            const old = mergedVariants[index];
            mergedVariants[index] = {
              ...old,
              ...incoming,
              is_visible: old.is_visible !== false,
              specifications: mergeSections(incoming.specifications, old.specifications),
              price: incoming.price || old.price || 0,
              colors: incoming.colors?.length ? incoming.colors : (old.colors || []),
              color_images: { ...(old.color_images || old.colorImages || {}), ...(incoming.color_images || {}) },
              description: incoming.description || old.description || "",
              image_url: incoming.image_url || old.image_url || "",
              gallery: incoming.gallery?.length ? unique([...(old.gallery || []), ...incoming.gallery]) : (old.gallery || []),
              image_links: { ...(old.image_links || {}), ...(incoming.image_links || {}) }
            };
          } else mergedVariants.push(incoming);
        }
        const payload = {
          ...(existing || {}),
          ...model,
          brand: model.brand,
          name: model.name,
          brand_slug: existing?.brand_slug || model.brand_slug,
          condition: existing?.condition || model.condition || "New",
          price: model.price || existing?.price || 0,
          max_price: model.max_price || existing?.max_price || model.price || 0,
          price_range_label: model.price_range_label || existing?.price_range_label || "",
          body_type: model.body_type || existing?.body_type || existing?.vehicle_type || existing?.type || "",
          fuel_type: model.fuel_type || existing?.fuel_type || "",
          transmission: model.transmission || existing?.transmission || "",
          engine: model.engine || existing?.engine || "",
          power: model.power || existing?.power || "",
          mileage: model.mileage || existing?.mileage || "",
          torque: model.torque || existing?.torque || "",
          seating: model.seating || existing?.seating || "",
          boot_space: model.boot_space || existing?.boot_space || "",
          safety_rating: model.safety_rating || existing?.safety_rating || "",
          launch_year: model.launch_year || existing?.launch_year || "",
          range_km: model.range_km || existing?.range_km || "",
          description: model.description || existing?.description || existing?.overview || "",
          variants: mergedVariants,
          gallery: unique([...(existing?.gallery || []), ...(model.gallery || [])]),
          image_links: { ...(existing?.image_links || {}), ...(model.image_links || {}) },
          color_images: { ...(existing?.color_images || existing?.colorImages || {}), ...(model.color_images || {}) },
          image_url: model.image_url || existing?.image_url || "",
          brochure_url: model.brochure_url || existing?.brochure_url || "",
          color_reference_url: model.color_reference_url || existing?.color_reference_url || "",
          colors: unique([...(existing?.colors || []), ...(model.colors || [])]),
          model_specifications: model.model_specifications,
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
      setResult("Import complete: " + created + " new model, " + updated + " updated model. " + summary.variants + " variants, " + summary.specifications + " specification entries, " + summary.images + " car image links aur " + summary.colorImages + " colour image links process hue.");
      const refreshed = await base44.entities.Car.list("-created_date", 500);
      setPreview(current => current ? { ...current, existingCars: Array.isArray(refreshed) ? refreshed : [] } : current);
    } catch (error) {
      setErrors([error.message || "Import save nahi ho saka."]);
    } finally { setSaving(false); }
  };

  const formatPrice = amount => amount ? "₹" + (amount / 100000).toFixed(2) + " Lakh" : "—";

  return <div className="space-y-5">
    <div>
      <h2 className="text-xl font-semibold">Bulk Car Comparison Excel Import</h2>
      <p className="mt-1 text-sm text-muted-foreground">Ab original comparison-sheet format upload karein: Key Highlights, Specifications, Colours, Brochure aur Images ek hi sheet mein. Pehle preview/validation hoga; confirm karne par hi Admin data store update hoga.</p>
    </div>

    <div className="grid gap-3 md:grid-cols-2">
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-hairline bg-card p-6 text-center hover:border-primary">
        {loading ? <Loader2 className="h-7 w-7 animate-spin text-primary"/> : <Upload className="h-7 w-7 text-primary"/>}
        <span className="mt-2 text-sm font-semibold">{loading ? "Excel validate ho rahi hai..." : file ? file.name : "Choose original comparison Excel"}</span>
        <span className="mt-1 text-xs text-muted-foreground">.xlsx / .xls · Single model comparison workbook</span>
        <input type="file" accept=".xlsx,.xls" className="hidden" disabled={loading || saving} onChange={event => { inspectFile(event.target.files?.[0]); event.target.value = ""; }}/>
      </label>
      <div className="rounded-xl border border-hairline bg-card p-4">
        <div className="flex items-center gap-2 font-semibold"><FileSpreadsheet className="h-5 w-5 text-primary"/> Supported Excel structure</div>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Variant names and prices from Key Highlights.</li>
          <li>All specification sections and their variant-wise values.</li>
          <li>Variant-wise colours, colour-wise image URLs, brochure URL and colour reference URL.</li>
          <li>Model description and variant-wise descriptions.</li>
          <li>Car Image, Front Left, Front, Front Right, Side and Interior image links.</li>
          <li>Minimum / maximum model price from the lowest / highest variant price.</li>
        </ul>
      </div>
    </div>

    <div className="rounded-xl border border-hairline bg-card p-4">
      <h3 className="font-semibold">Import safety & price rules</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Brand + model exact match se existing car update hoga; match na mile to new car create hoga.</li>
        <li>Variant price source ke Ex-showroom price se rupees mein save hoga. Model price lowest variant aur maximum price highest variant hoga.</li>
        <li>On-road price Excel mein na ho to blank hi rahega; ex-showroom ko on-road price nahi banaya jayega.</li>
        <li>Existing unmatched variants, visibility settings, extra specification sections aur existing images preserve rahenge.</li>
        <li>Blank specification values import nahi hongi; koi missing technical value guess nahi hogi.</li>
      </ul>
    </div>

    {errors.length > 0 && <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800"><div className="mb-2 flex items-center gap-2 font-semibold"><XCircle className="h-4 w-4"/> Validation / Import errors</div><ul className="list-disc space-y-1 pl-5">{errors.map((error, index) => <li key={index}>{error}</li>)}</ul></div>}
    {warnings.length > 0 && <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"><div className="mb-2 flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4"/> Review notes</div><ul className="list-disc space-y-1 pl-5">{warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></div>}
    {result && <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 className="mr-2 inline h-4 w-4"/>{result}</div>}

    {preview && <div className="space-y-3 rounded-xl border border-hairline bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="font-semibold">Import Preview</h3><p className="text-xs text-muted-foreground">Abhi tak database mein save nahi hua hai.</p></div>
        <div className="flex flex-wrap gap-4 text-sm"><span><b>{summary.models}</b> model</span><span><b>{summary.variants}</b> variants</span><span><b>{summary.specifications}</b> specification values</span><span><b>{summary.images}</b> car images</span><span><b>{summary.colorImages}</b> colour images</span></div>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead><tr className="border-b border-hairline text-left text-xs uppercase text-muted-foreground"><th className="py-2 pr-3">Brand</th><th className="py-2 pr-3">Model</th><th className="py-2 pr-3">Variants</th><th className="py-2 pr-3">Price range</th><th className="py-2 pr-3">Images</th><th className="py-2">Action</th></tr></thead><tbody>{preview.models.map(model => {const exists=preview.existingCars.some(car=>norm(car.brand)===norm(model.brand)&&norm(car.name)===norm(model.name));return <tr key={model.brand+"-"+model.name} className="border-b border-hairline/70"><td className="py-3 pr-3">{model.brand}</td><td className="py-3 pr-3 font-medium">{model.name}</td><td className="py-3 pr-3">{model.variants.length}</td><td className="py-3 pr-3">{formatPrice(model.price)} – {formatPrice(model.max_price)}</td><td className="py-3 pr-3">{model.gallery.length}</td><td className="py-3">{exists?"Update existing":"Create new"}</td></tr>;})}</tbody></table></div>
      <div className="rounded-lg bg-secondary/50 p-3 text-sm">
        <div className="mb-2 flex items-center gap-2 font-medium"><ImageIcon className="h-4 w-4"/> Image link preview</div>
        <div className="flex flex-wrap gap-3">{Object.entries(preview.models[0]?.image_links || {}).map(([key,url]) => <a key={key} href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline"><Link2 className="h-3 w-3"/>{key.replace(/_/g," ")}</a>)}</div>
        <div className="mt-3 border-t border-hairline pt-3"><p className="mb-2 text-xs font-semibold text-muted-foreground">Colour-wise image links</p><div className="flex flex-wrap gap-3">{Object.entries(preview.models[0]?.color_images || {}).map(([name,url]) => <a key={name} href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline"><Link2 className="h-3 w-3"/>{name}</a>)}</div></div>
        {preview.models[0]?.description && <p className="mt-3 border-t border-hairline pt-3 text-xs text-muted-foreground"><b>Model description:</b> {preview.models[0].description}</p>}
      </div>
      <div className="flex flex-wrap justify-end gap-2"><button onClick={reset} disabled={saving} className="btn-ghost px-4 py-2 text-xs">Clear preview</button><button onClick={importData} disabled={saving || loading || errors.length>0} className="btn-showcardetail inline-flex items-center gap-2 px-4 py-2 text-xs">{saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Upload className="h-4 w-4"/>}{saving?"Importing...":"Confirm & Import to Admin"}</button></div>
    </div>}
  </div>;
}
