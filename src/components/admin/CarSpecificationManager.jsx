import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Plus, Trash2, Save, Loader2, Search, Upload, FileDown, CarFront, Eye, EyeOff } from "lucide-react";
import * as XLSX from "xlsx";

const normalize = value => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const clone = value => JSON.parse(JSON.stringify(value || []));
const emptyVariant = () => ({ name: "", is_visible: true, price: "", fuel_type: "", transmission: "", mileage: "", engine: "", power: "", torque: "", colors: [], specifications: [] });



const trimVariantName = item => {
  let name = String(item?.name || "Variant").trim();
  [item?.fuel_type, item?.transmission].filter(Boolean).forEach(token => {
    const suffix = String(token).trim();
    if (suffix && name.toLowerCase().endsWith(suffix.toLowerCase())) name = name.slice(0, -suffix.length).trim();
  });
  return name.replace(/\\s+(petrol|diesel|cng|electric|hybrid|manual|automatic|amt|cvt|dct|at|mt)$/i, "").trim() || String(item?.name || "Variant");
};
const buildMainVariants = (car) => {
  if (Array.isArray(car?.main_variants)) return clone(car.main_variants).map(group => ({...group, subvariants: Array.isArray(group.subvariants) ? group.subvariants : []}));
  const groups = new Map();
  (Array.isArray(car?.variants) ? car.variants : []).forEach((variant, index) => {
    const name = trimVariantName(variant);
    if (!groups.has(name)) groups.set(name, {name, is_visible: true, subvariants: []});
    groups.get(name).subvariants.push({...variant, _legacy_index:index});
  });
  return [...groups.values()];
};
const flattenMainVariants = groups => groups.flatMap(group => (group.subvariants || []).map(sub => ({
  ...sub,
  name: String(group.name || "").trim(),
  is_visible: group.is_visible !== false && sub.is_visible !== false
})));

function downloadTemplate() {
  const workbook = XLSX.utils.book_new();
  const variants = [
    ["Variant Name", "Price", "Fuel Type", "Transmission", "Mileage", "Engine", "Power", "Torque"],
    ["LXi", 799000, "Petrol", "Manual", "17.38 kmpl", "1462 cc", "103 bhp", "137 Nm"],
    ["VXi", 899000, "Petrol", "Manual", "17.38 kmpl", "1462 cc", "103 bhp", "137 Nm"]
  ];
  const specifications = [
    ["Variant Name", "Section", "Specification", "Value"],
    ["LXi", "Engine & Transmission", "Engine", "1462 cc"],
    ["LXi", "Engine & Transmission", "Max Power", "103 bhp"],
    ["VXi", "Engine & Transmission", "Engine", "1462 cc"]
  ];
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(variants), "Variants");
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(specifications), "Specifications");
  XLSX.writeFile(workbook, "VahanHub-Car-Variants-Template.xlsx");
}

function parseWorkbook(file, existingVariants = [], selectedCarName = "") {
  return file.arrayBuffer().then(buffer => {
    const workbook = XLSX.read(buffer, { type: "array" });
    const modelKey = normalize(selectedCarName);
    const modelNames = ["Alto K10", "S-Presso", "Celerio", "Wagon R", "Swift", "Dzire", "Eeco"];
    const modelName = modelNames.find(name => normalize(name) === modelKey);
    if (!modelName) throw new Error("Pehle Excel ke 7 models mein se matching car select karein.");

    const commonRows = XLSX.utils.sheet_to_json(workbook.Sheets["Common Specs"], { header: 1, defval: "" });
    const commonHeaderIndex = commonRows.findIndex(row => normalize(row[0]) === "item");
    if (commonHeaderIndex < 0) throw new Error("Common Specs sheet mein Item header nahi mila.");
    const commonHeaders = commonRows[commonHeaderIndex].map(value => String(value || "").trim());
    const modelColumn = commonHeaders.findIndex(value => normalize(value) === modelKey);
    if (modelColumn < 0) throw new Error("Common Specs mein " + modelName + " ka column nahi mila.");

    const commonMap = {};
    for (const row of commonRows.slice(commonHeaderIndex + 1)) {
      const label = String(row[0] || "").trim();
      const value = String(row[modelColumn] ?? "").trim();
      if (label && value) commonMap[label] = value;
    }
    const priceLabel = commonMap["Ex-showroom range (CarDekho/CarWale)"] || "";
    const lakhValues = [...priceLabel.matchAll(/(\d+(?:\.\d+)?)\s*lakh/gi)].map(match => Number(match[1]));
    const minPrice = lakhValues.length ? Math.round(Math.min(...lakhValues) * 100000) : 0;
    const maxPrice = lakhValues.length > 1 ? Math.round(Math.max(...lakhValues) * 100000) : 0;
    const modelSpecifications = [{
      section: "Common Specifications",
      items: Object.entries(commonMap).map(([label, value]) => ({ label, value }))
    }];

    const variantSheetName = modelName + " Variants";
    const featureSheetName = modelName + " Features";
    const variantSheet = workbook.Sheets[variantSheetName];
    if (!variantSheet) throw new Error(variantSheetName + " sheet nahi mili.");
    const rows = XLSX.utils.sheet_to_json(variantSheet, { header: 1, defval: "" });
    const headerIndex = rows.findIndex(row => row.some(cell => normalize(cell) === "variant"));
    if (headerIndex < 0) throw new Error(variantSheetName + " mein Variant header nahi mila.");
    const headers = rows[headerIndex].map(value => String(value || "").trim());
    const col = name => headers.findIndex(header => normalize(header) === normalize(name));
    const valueAt = (row, name) => {
      const index = col(name);
      return index < 0 ? "" : row[index] ?? "";
    };
    const variantRows = rows.slice(headerIndex + 1).filter(row => String(valueAt(row, "Variant")).trim());

    const featureRows = featureSheetName && workbook.Sheets[featureSheetName]
      ? XLSX.utils.sheet_to_json(workbook.Sheets[featureSheetName], { header: 1, defval: "" })
      : [];
    const featureHeaderIndex = featureRows.findIndex(row => normalize(row[0]) === "category" && normalize(row[1]) === "feature");
    const featureHeaders = featureHeaderIndex >= 0 ? featureRows[featureHeaderIndex].map(value => String(value || "").trim()) : [];
    const featureColumns = featureHeaders.map((header, index) => ({ header, index })).filter(item => item.index >= 2 && item.header);

    const variants = variantRows.map(row => {
      const name = String(valueAt(row, "Variant")).trim();
      const fuel = String(valueAt(row, "Fuel")).trim();
      const transmission = String(valueAt(row, "Transmission")).trim();
      const engine = String(valueAt(row, "Engine")).trim();
      const power = String(valueAt(row, "Power")).trim();
      const mileage = String(valueAt(row, "Mileage (ARAI)")).trim();
      const onRoad = valueAt(row, "On-road price, New Delhi (Rs lakh)");
      const exShowroom = valueAt(row, "Ex-showroom (Rs lakh)");
      const onRoadAlternate = valueAt(row, "On-road, New Delhi (Rs lakh)");
      const priceLakh = Number(onRoad !== "" ? onRoad : (onRoadAlternate !== "" ? onRoadAlternate : exShowroom));
      const specifications = [];
      const add = (sectionName, label, value) => {
        if (value === "" || value == null) return;
        let section = specifications.find(item => item.section === sectionName);
        if (!section) { section = { section: sectionName, items: [] }; specifications.push(section); }
        section.items.push({ label, value: String(value) });
      };
      add("Engine & Transmission", "Fuel", fuel);
      add("Engine & Transmission", "Transmission", transmission);
      add("Engine & Transmission", "Engine", engine);
      add("Engine & Transmission", "Power", power);
      add("Engine & Transmission", "Mileage (ARAI)", mileage);
      const seats = valueAt(row, "Seats");
      add("Dimensions & Capacity", "Seats", seats);
      const dualTone = valueAt(row, "Dual-tone");
      add("Exterior", "Dual-tone", dualTone);
      if (Number.isFinite(priceLakh) && priceLakh > 0) {
        add("Price", onRoad !== "" || onRoadAlternate !== "" ? "On-road Price (New Delhi)" : "Ex-showroom Price", "₹" + priceLakh.toFixed(2) + " lakh");
      }
      // Preserve every populated source column, including columns added later to the workbook.
      headers.forEach((header, index) => {
        if (!header || normalize(header) === "variant" || normalize(header) === "fuel" ||
            normalize(header) === "transmission" || normalize(header) === "engine" ||
            normalize(header) === "power" || normalize(header) === "mileagearai" ||
            normalize(header) === "onroadpricenewdelhirs lakh" || normalize(header) === "exshowroomrslakh" ||
            normalize(header) === "onroadnewdelhirs lakh" || normalize(header) === "seats" ||
            normalize(header) === "dualtone" || normalize(header) === "number") return;
        const value = row[index];
        if (value !== "" && value != null) add("Other Variant Details", header, value);
      });

      if (featureHeaderIndex >= 0) {
        let category = "General";
        for (const featureRow of featureRows.slice(featureHeaderIndex + 1)) {
          const label = String(featureRow[1] || "").trim();
          if (!label) {
            if (String(featureRow[0] || "").trim()) category = String(featureRow[0]).trim();
            continue;
          }
          const normalizedVariant = normalize(name);
          const matchedColumn = featureColumns
            .filter(item => {
              const normalizedHeader = normalize(item.header);
              return normalizedVariant === normalizedHeader ||
                normalizedVariant.startsWith(normalizedHeader) ||
                (normalizedHeader === "vxio" && normalizedVariant.startsWith("vxiopt"));
            })
            .sort((a, b) => normalize(b.header).length - normalize(a.header).length)[0];
          if (!matchedColumn) continue;
          const featureValue = String(featureRow[matchedColumn.index] ?? "").trim();
          if (!featureValue) continue; // Blank means unspecified in the source, not "No".
          add(category, label, featureValue);
        }
      }

      return {
        name,
        is_visible: true,
        price: Number.isFinite(priceLakh) && priceLakh > 0 ? Math.round(priceLakh * 100000) : 0,
        fuel_type: fuel,
        transmission,
        mileage,
        engine,
        power,
        torque: "",
        colors: [],
        dual_tone: String(dualTone || ""),
        specifications
      };
    });

    if (!variants.length) throw new Error(variantSheetName + " mein koi variant data nahi mila.");
    const merged = existingVariants.filter(old => !variants.some(next => normalize(old.name) === normalize(next.name)));
    merged.push(...variants);
    return {
      variants: merged,
      modelSpecifications,
      modelData: {
        price: minPrice,
        max_price: maxPrice,
        price_range_label: priceLabel,
        body_type: commonMap["Body type"] || "",
        fuel_type: commonMap["Fuel options"] || "",
        engine: commonMap["Engine"] || "",
        power: commonMap["Petrol power"] || "",
        mileage: commonMap["Mileage (ARAI)"] || "",
        transmission: commonMap["Transmission"] || "",
        seating: commonMap["Seats"] || "",
        showroom: commonMap["Showroom"] || ""
      }
    };
  });
}
async function migrateLegacyVariantRows(rows) {
  const groups = new Map();
  rows.filter(car => car.model_name && normalize(car.name) !== normalize(car.model_name)).forEach(car => {
    const key = normalize(car.brand) + "|" + normalize(car.model_name);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(car);
  });
  for (const children of groups.values()) {
    const first = children[0];
    const modelName = String(first.model_name).trim();
    const parent = rows.find(car => !children.some(child => child.id === car.id) &&
      normalize(car.brand) === normalize(first.brand) &&
      (normalize(car.name) === normalize(modelName) || normalize(car.name) === normalize(String(first.brand || "") + modelName)));
    const variants = [...(parent?.variants || [])];
    for (const child of children) {
      let variantName = String(child.name || "").trim();
      const brandPrefix = String(child.brand || "").trim();
      if (brandPrefix && variantName.toLowerCase().startsWith(brandPrefix.toLowerCase())) variantName = variantName.slice(brandPrefix.length).trim();
      if (variantName.toLowerCase().startsWith(modelName.toLowerCase())) variantName = variantName.slice(modelName.length).trim();
      variantName = variantName || String(child.name || "Variant");
      const variant = {
        name: variantName, is_visible: child.is_visible !== false, price: child.price || 0, fuel_type: child.fuel_type || "",
        transmission: child.transmission || "", mileage: child.mileage || "",
        engine: child.engine || "", power: child.power || "", torque: child.torque || "",
        specifications: child.specifications || []
      };
      const existingIndex = variants.findIndex(v => normalize(v.name) === normalize(variant.name));
      if (existingIndex >= 0) variants[existingIndex] = { ...variants[existingIndex], ...variant };
      else variants.push(variant);
    }
    let parentId = parent?.id;
    if (parentId) {
      await base44.entities.Car.update(parentId, { variants });
    } else {
      const { id, model_name, ...base } = first;
      const created = await base44.entities.Car.create({ ...base, name: modelName, variants });
      parentId = created?.id;
    }
    if (parentId) {
      for (const child of children) await base44.entities.Car.delete(child.id);
    }
  }
  return base44.entities.Car.list("-created_date", 500);
}

export default function CarSpecificationManager() {
  const [cars, setCars] = useState(null);
  const [selectedId, setSelectedId] = useState("");
  const [variants, setVariants] = useState([]);
  const [mainVariants, setMainVariants] = useState([]);
  const [activeMainVariant, setActiveMainVariant] = useState(0);
  const [activeSubvariant, setActiveSubvariant] = useState(0);
  const [modelSpecifications, setModelSpecifications] = useState([]);
  const [modelData, setModelData] = useState({});
  const [search, setSearch] = useState("");
  const [activeVariant, setActiveVariant] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    let rows = await base44.entities.Car.list("-created_date", 500);
    rows = Array.isArray(rows) ? rows : [];
    if (rows.some(car => car.model_name && normalize(car.name) !== normalize(car.model_name))) {
      rows = await migrateLegacyVariantRows(rows);
    }
    const safe = (Array.isArray(rows) ? rows : []).filter(car => !car.model_name || normalize(car.name) === normalize(car.model_name));
    setCars(safe);
    if (!selectedId && safe.length) {
      setSelectedId(safe[0].id);
      setVariants(clone(safe[0].variants));
      setMainVariants(buildMainVariants(safe[0]));
      setModelSpecifications(clone(safe[0].model_specifications));
      setModelData({ price: safe[0].price ?? "", max_price: safe[0].max_price ?? "", price_range_label: safe[0].price_range_label || "" });
    }
    return safe;
  };
  useEffect(() => { load().catch(e => setError(e.message || "Unable to load car models.")); }, []);

  const selected = cars?.find(car => car.id === selectedId) || null;
  const filtered = useMemo(() => (cars || []).filter(car =>
    normalize([car.brand, car.name].join(" ")).includes(normalize(search))
  ), [cars, search]);

  const chooseCar = car => {
    setSelectedId(car.id);
    setVariants(clone(car.variants));
    setMainVariants(buildMainVariants(car));
    setModelSpecifications(clone(car.model_specifications));
    setModelData({ price: car.price ?? "", max_price: car.max_price ?? "", price_range_label: car.price_range_label || "" });
    setActiveVariant(0);
    setMessage("");
    setError("");
  };
  const updateVariant = (index, patch) => setVariants(current => current.map((v, i) => i === index ? { ...v, ...patch } : v));
  const addVariant = () => { setVariants(current => [...current, emptyVariant()]); setActiveVariant(variants.length); };
  const removeVariant = index => { setVariants(current => current.filter((_, i) => i !== index)); setActiveVariant(0); };
  const toggleVariantVisibility = index => updateVariant(index, { is_visible: variants[index]?.is_visible === false ? true : false });
  const updateSection = (variantIndex, sectionIndex, patch) => setVariants(current => current.map((v, i) => i !== variantIndex ? v : ({ ...v, specifications: v.specifications.map((s, j) => j === sectionIndex ? { ...s, ...patch } : s) })));
  const updateItem = (variantIndex, sectionIndex, itemIndex, patch) => setVariants(current => current.map((v, i) => i !== variantIndex ? v : ({ ...v, specifications: v.specifications.map((s, j) => j !== sectionIndex ? s : ({ ...s, items: s.items.map((item, k) => k === itemIndex ? { ...item, ...patch } : item) })) })));
  const addSection = index => updateVariant(index, { specifications: [...(variants[index]?.specifications || []), { section: "New Section", items: [] }] });
  const addItem = (vi, si) => updateSection(vi, si, { items: [...(variants[vi]?.specifications?.[si]?.items || []), { label: "", value: "" }] });
  const save = async () => {
    if (!selected) return;
    if (mainVariants.some(group => !String(group.name || "").trim() || (group.subvariants||[]).some(sub => !String(sub.fuel_type||"").trim() && !String(sub.transmission||"").trim()))) { setError("Har main variant ka name aur har subvariant ka fuel ya transmission required hai."); return; }
    setSaving(true); setError(""); setMessage("");
    try {
      const variantsToSave = flattenMainVariants(mainVariants).map(variant => ({ ...variant, colors: (Array.isArray(variant.colors) ? variant.colors : []).map(color => String(color || "").trim()).filter(Boolean) }));
      await base44.entities.Car.update(selected.id, {
        ...modelData,
        variants: variantsToSave,
        main_variants: mainVariants,
        model_specifications: modelSpecifications,
        price: Number(modelData.price) || 0,
        max_price: Number(modelData.max_price) || 0,
        price_range_label: modelData.price_range_label || ""
      });
      setVariants(variantsToSave);
      setCars(current => current.map(car => car.id === selected.id ? {
        ...car, ...modelData, variants: clone(variantsToSave), main_variants: clone(mainVariants), model_specifications: clone(modelSpecifications),
        price: Number(modelData.price) || 0, max_price: Number(modelData.max_price) || 0,
        price_range_label: modelData.price_range_label || ""
      } : car));
      setMessage("Car variants and specifications saved successfully.");
    } catch (e) { setError(e.message || "Unable to save variants."); }
    finally { setSaving(false); }
  };
  const uploadExcel = async file => {
    if (!file || !selected) return;
    setUploading(true); setError(""); setMessage("");
    try {
      const parsed = await parseWorkbook(file, variants, selected.name);
      setVariants(parsed.variants);
      setMainVariants(buildMainVariants({variants: parsed.variants}));
      setModelSpecifications(parsed.modelSpecifications);
      setModelData(parsed.modelData);
      setActiveVariant(0);
      setMessage(parsed.variants.length + " variants aur Common Specs Excel se load ho gaye. Save button dabakar car model mein save karein.");
    } catch (e) { setError(e.message || "Excel upload failed."); }
    finally { setUploading(false); }
  };

  if (!cars) return <Loader2 className="h-5 w-5 animate-spin" />;
  return <div className="space-y-5">
    <div><h2 className="text-xl font-semibold">Car Variants & Specifications</h2><p className="mt-1 text-sm text-muted-foreground">Pehle Cars tab mein main model add karein. Yahan us model ke variants aur har variant ki specifications manage karein.</p></div>
    {message && <p className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
    {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="rounded-xl border border-hairline bg-card p-3">
        <div className="relative mb-3"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search car model" className="w-full border border-hairline bg-background py-2 pl-9 pr-3 text-sm"/></div>
        <div className="max-h-[620px] space-y-1 overflow-y-auto">
          {filtered.map(car=><button key={car.id} onClick={()=>chooseCar(car)} className={`flex w-full items-center gap-3 rounded-lg p-2 text-left ${selectedId===car.id?"bg-primary/10 text-primary":"hover:bg-secondary"}`}>
            <img src={car.image_url || car.gallery?.[0] || ""} alt="" className="h-12 w-16 rounded object-cover"/>
            <span className="min-w-0"><span className="block truncate text-sm font-semibold">{car.name}</span><span className="block truncate text-xs text-muted-foreground">{car.brand} · {(car.main_variants||buildMainVariants(car)).length} main variants</span></span>
          </button>)}
          {!filtered.length && <p className="p-4 text-center text-sm text-muted-foreground">No car models found. Add a main car in Cars tab first.</p>}
        </div>
      </aside>
      <div className="min-w-0 space-y-4">
        {selected ? <>
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-hairline bg-card p-4">
            <img src={selected.image_url || selected.gallery?.[0] || ""} alt={selected.name} className="h-20 w-28 rounded-lg object-cover"/>
            <div className="min-w-0 flex-1"><p className="text-xs uppercase tracking-wider text-primary">{selected.brand}</p><h3 className="text-lg font-bold">{selected.name}</h3><p className="text-xs text-muted-foreground">{mainVariants.length} main variants · {flattenMainVariants(mainVariants).length} subvariants</p></div>
            <button onClick={downloadTemplate} className="btn-ghost flex items-center gap-2 px-3 py-2 text-xs"><FileDown className="h-4 w-4"/> Download Excel Format</button>
            <label className="btn-ghost flex cursor-pointer items-center gap-2 px-3 py-2 text-xs"><Upload className="h-4 w-4"/>{uploading?"Reading Excel...":"Upload Excel"}<input type="file" accept=".xlsx,.xls" className="hidden" disabled={uploading} onChange={e=>{uploadExcel(e.target.files?.[0]);e.target.value="";}}/></label>
            <button onClick={addVariant} className="btn-ghost flex items-center gap-1 px-3 py-2 text-xs"><Plus className="h-4 w-4"/> Add Variant</button>
            <button onClick={save} disabled={saving} className="btn-showcardetail flex items-center gap-2 px-4 py-2 text-xs">{saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4"/>} Save</button>
          </div>
          {modelSpecifications.length > 0 && <div className="rounded-xl border border-hairline bg-card p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-semibold">Model Common Specifications</h4>
              <span className="text-xs text-muted-foreground">Minimum / Maximum price</span>
            </div>
            <div className="mb-3 grid gap-3 sm:grid-cols-2">
              <label className="text-xs text-muted-foreground">Minimum Price (₹)<input type="number" min="0" value={modelData.price ?? ""} onChange={e=>setModelData(current=>({...current,price:e.target.value}))} className="mt-1 w-full border border-hairline bg-background px-3 py-2 text-sm"/></label>
              <label className="text-xs text-muted-foreground">Maximum Price (₹)<input type="number" min="0" value={modelData.max_price ?? ""} onChange={e=>setModelData(current=>({...current,max_price:e.target.value}))} className="mt-1 w-full border border-hairline bg-background px-3 py-2 text-sm"/></label>
            </div>
            <div className="space-y-3">
              {modelSpecifications.map((section,si)=><div key={si} className="rounded-lg border border-hairline">
                <div className="border-b border-hairline p-3 text-sm font-semibold">{section.section}</div>
                {(section.items||[]).map((item,ii)=><div key={ii} className="grid grid-cols-2 gap-2 border-b border-hairline p-3 text-sm last:border-0"><span className="text-muted-foreground">{item.label}</span><span className="font-medium">{item.value}</span></div>)}
              </div>)}
            </div>
          </div>}
          <section className="space-y-4 rounded-xl border border-hairline bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h4 className="font-semibold">Main Variants & Subvariants</h4><p className="text-xs text-muted-foreground">Frontend par main variant ka naam dikhega; pencil popup mein uske subvariants.</p></div>
              <button type="button" onClick={()=>{setMainVariants(current=>[...current,{name:"",is_visible:true,subvariants:[]}]);setActiveMainVariant(mainVariants.length);setActiveSubvariant(0);}} className="btn-ghost px-3 py-2 text-xs"><Plus className="mr-1 inline h-4 w-4"/>Add Main Variant</button>
            </div>
            <div className="flex flex-wrap gap-2 border-b border-hairline pb-3">
              {mainVariants.map((group,index)=><button type="button" key={index} onClick={()=>{setActiveMainVariant(index);setActiveSubvariant(0);}} className={"rounded-lg border px-3 py-2 text-sm "+(activeMainVariant===index?"border-primary bg-primary/10 text-primary":"border-hairline")}>{group.name||"New Main Variant"} ({(group.subvariants||[]).length})</button>)}
            </div>
            {mainVariants[activeMainVariant] && <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <label className="min-w-[220px] flex-1 text-xs text-muted-foreground">Main Variant Name<input value={mainVariants[activeMainVariant].name||""} onChange={e=>setMainVariants(current=>current.map((g,i)=>i===activeMainVariant?{...g,name:e.target.value}:g))} placeholder="e.g. VXi Opt" className="mt-1 w-full border border-hairline bg-background px-3 py-2 text-sm"/></label>
                <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={mainVariants[activeMainVariant].is_visible!==false} onChange={e=>setMainVariants(current=>current.map((g,i)=>i===activeMainVariant?{...g,is_visible:e.target.checked}:g))}/>Show on website</label>
                <button type="button" onClick={()=>{setMainVariants(current=>current.filter((_,i)=>i!==activeMainVariant));setActiveMainVariant(0);}} className="pb-2 text-xs text-red-600"><Trash2 className="mr-1 inline h-4 w-4"/>Remove Main Variant</button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h5 className="font-semibold">Subvariants</h5>
                <button type="button" onClick={()=>{setMainVariants(current=>current.map((g,i)=>i===activeMainVariant?{...g,subvariants:[...(g.subvariants||[]),{name:g.name||"",is_visible:true,price:"",fuel_type:"",transmission:"",mileage:"",engine:"",power:"",torque:"",colors:[],specifications:[]}]}:g));setActiveSubvariant((mainVariants[activeMainVariant].subvariants||[]).length);}} className="btn-ghost px-3 py-2 text-xs"><Plus className="mr-1 inline h-4 w-4"/>Add Subvariant</button>
              </div>
              {(mainVariants[activeMainVariant].subvariants||[]).map((sub,index)=><button type="button" key={index} onClick={()=>setActiveSubvariant(index)} className={"mr-2 rounded-lg border px-3 py-2 text-xs "+(activeSubvariant===index?"border-primary bg-primary/10 text-primary":"border-hairline")}>{sub.fuel_type||"Fuel"} | {sub.transmission||"Transmission"}</button>)}
              {mainVariants[activeMainVariant].subvariants?.[activeSubvariant] && <div className="space-y-3 rounded-lg border border-hairline p-3">
                <div className="flex items-center justify-between"><b className="text-sm">Subvariant Details</b><button type="button" onClick={()=>{setMainVariants(current=>current.map((g,i)=>i===activeMainVariant?{...g,subvariants:g.subvariants.filter((_,j)=>j!==activeSubvariant)}:g));setActiveSubvariant(0);}} className="text-xs text-red-600"><Trash2 className="mr-1 inline h-4 w-4"/>Remove Subvariant</button></div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {["fuel_type","transmission","price","mileage","engine","power","torque"].map(field=><label key={field} className="text-xs text-muted-foreground">{({fuel_type:"Fuel Type",transmission:"Transmission",price:"Price (₹)",mileage:"Mileage",engine:"Engine",power:"Power",torque:"Torque"})[field]}<input type={field==="price"?"number":"text"} value={mainVariants[activeMainVariant].subvariants[activeSubvariant][field]??""} onChange={e=>setMainVariants(current=>current.map((g,i)=>i!==activeMainVariant?g:{...g,subvariants:g.subvariants.map((s,j)=>j!==activeSubvariant?s:{...s,[field]:e.target.value})}))} className="mt-1 w-full border border-hairline bg-background px-3 py-2 text-sm"/></label>)}
                </div>
                <label className="block text-xs text-muted-foreground">Colours (comma-separated)<input value={(mainVariants[activeMainVariant].subvariants[activeSubvariant].colors||[]).join(", ")} onChange={e=>setMainVariants(current=>current.map((g,i)=>i!==activeMainVariant?g:{...g,subvariants:g.subvariants.map((s,j)=>j!==activeSubvariant?s:{...s,colors:e.target.value.split(",").map(x=>x.trim()).filter(Boolean)})}))} className="mt-1 w-full border border-hairline bg-background px-3 py-2 text-sm"/></label>
                <label className="block text-xs text-muted-foreground">Specifications (JSON: section/items)<textarea rows={7} defaultValue={JSON.stringify(mainVariants[activeMainVariant].subvariants[activeSubvariant].specifications||[],null,2)} onBlur={e=>{try{const specs=JSON.parse(e.target.value);if(!Array.isArray(specs))throw new Error("Specifications must be an array");setMainVariants(current=>current.map((g,i)=>i!==activeMainVariant?g:{...g,subvariants:g.subvariants.map((s,j)=>j!==activeSubvariant?s:{...s,specifications:specs})}));}catch{setError("Specifications JSON invalid hai. Save se pehle valid JSON enter karein.");}}} className="mt-1 w-full border border-hairline bg-background px-3 py-2 font-mono text-xs"/></label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mainVariants[activeMainVariant].subvariants[activeSubvariant].is_visible!==false} onChange={e=>setMainVariants(current=>current.map((g,i)=>i!==activeMainVariant?g:{...g,subvariants:g.subvariants.map((s,j)=>j!==activeSubvariant?s:{...s,is_visible:e.target.checked})}))}/>Show this subvariant on website</label>
              </div>}
            </div>}
            {!mainVariants.length && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No main variants. Click Add Main Variant.</p>}
          </section>
          {!variants.length && <div className="rounded-xl border border-dashed border-hairline p-10 text-center"><CarFront className="mx-auto mb-2 h-8 w-8 text-muted-foreground"/><p className="text-sm text-muted-foreground">No variants yet. Upload an Excel file or add the first variant.</p></div>}
        </> : <p className="rounded-xl border border-dashed border-hairline p-10 text-center text-sm text-muted-foreground">Select a car model to manage variants.</p>}
      </div>
    </div>
  </div>;
}
