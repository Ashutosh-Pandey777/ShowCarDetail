import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Plus, Trash2, Save, Loader2, Search, Upload, FileDown, CarFront, Eye, EyeOff } from "lucide-react";
import * as XLSX from "xlsx";

const normalize = value => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const clone = value => JSON.parse(JSON.stringify(value || []));
const emptyVariant = () => ({ name: "", is_visible: true, price: "", fuel_type: "", transmission: "", mileage: "", engine: "", power: "", torque: "", colors: [], specifications: [] });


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

    // Restore only Swift VXi Opt from the Maruti Arena workbook.
    // This path merges one variant and preserves every other existing Swift variant.
    if (workbook.Sheets["Swift Variants"] && workbook.Sheets["Swift Features"]) {
      if (normalize(selectedCarName) !== "swift") {
        throw new Error("Maruti Arena workbook ka Swift VXi Opt data add karne ke liye pehle Swift model select karein.");
      }
      const variantRows = XLSX.utils.sheet_to_json(workbook.Sheets["Swift Variants"], { header: 1, defval: "" });
      const headerIndex = variantRows.findIndex(row => row.some(cell => normalize(cell) === "variant"));
      if (headerIndex < 0) throw new Error("Swift Variants sheet mein Variant header nahi mila.");
      const headers = variantRows[headerIndex].map(value => String(value || "").trim());
      const row = variantRows.slice(headerIndex + 1).find(values =>
        normalize(values[headers.findIndex(h => normalize(h) === "variant")]) === "vxiopt"
      );
      if (!row) throw new Error("Swift Variants sheet mein VXi Opt variant nahi mila.");
      const get = name => row[headers.findIndex(h => normalize(h) === normalize(name))] ?? "";
      const priceLakh = Number(get("On-road price, New Delhi (Rs lakh)"));
      const restored = {
        name: "VXi Opt",
        is_visible: true,
        price: Number.isFinite(priceLakh) ? Math.round(priceLakh * 100000) : 0,
        fuel_type: String(get("Fuel") || ""),
        transmission: String(get("Transmission") || ""),
        mileage: String(get("Mileage (ARAI)") || ""),
        engine: String(get("Engine") || ""),
        power: String(get("Power") || ""),
        torque: "",
        colors: [],
        specifications: []
      };
      const addSpec = (sectionName, label, value) => {
        let section = restored.specifications.find(item => item.section === sectionName);
        if (!section) {
          section = { section: sectionName, items: [] };
          restored.specifications.push(section);
        }
        section.items.push({ label, value: String(value ?? "") });
      };
      addSpec("Engine & Transmission", "Engine", restored.engine);
      addSpec("Engine & Transmission", "Max Power", restored.power);
      addSpec("Engine & Transmission", "Mileage (ARAI)", restored.mileage);
      addSpec("Price", "On-road Price (New Delhi)", "₹" + (priceLakh || 0).toFixed(2) + " lakh");

      const featureRows = XLSX.utils.sheet_to_json(workbook.Sheets["Swift Features"], { header: 1, defval: "" });
      const featureHeaderIndex = featureRows.findIndex(values =>
        normalize(values[0]) === "category" && normalize(values[1]) === "feature"
      );
      if (featureHeaderIndex >= 0) {
        const featureHeaders = featureRows[featureHeaderIndex].map(value => String(value || "").trim());
        const vxiOptIndex = featureHeaders.findIndex(value => normalize(value) === "vxi(o)");
        if (vxiOptIndex >= 0) {
          let category = "General";
          for (const values of featureRows.slice(featureHeaderIndex + 1)) {
            const label = String(values[1] || "").trim();
            if (!label) {
              if (String(values[0] || "").trim()) category = String(values[0]).trim();
              continue;
            }
            const value = String(values[vxiOptIndex] ?? "").trim();
            if (value) addSpec(category, label, value);
          }
        }
      }
      const merged = existingVariants.filter(item => normalize(item.name) !== "vxiopt");
      merged.push(restored);
      return merged;
    }
    const variantSheet = workbook.Sheets.Variants || workbook.Sheets[workbook.SheetNames[0]];
    const specSheet = workbook.Sheets.Specifications;
    if (!variantSheet) throw new Error("Excel file mein Variants sheet nahi mili. Template download karke use karein.");
    const variantRows = XLSX.utils.sheet_to_json(variantSheet, { defval: "" });
    const specRows = specSheet ? XLSX.utils.sheet_to_json(specSheet, { defval: "" }) : [];
    if (!variantRows.length) throw new Error("Variants sheet mein kam se kam ek variant add karein.");
    const variants = variantRows.map(row => ({
      name: String(row["Variant Name"] || row.Variant || "").trim(),
      price: Number(row.Price) || 0,
      fuel_type: String(row["Fuel Type"] || ""),
      transmission: String(row.Transmission || ""),
      mileage: String(row.Mileage || ""),
      engine: String(row.Engine || ""),
      power: String(row.Power || ""),
      torque: String(row.Torque || ""),
      colors: [],
      specifications: []
    })).filter(v => v.name);
    for (const row of specRows) {
      const variant = variants.find(v => normalize(v.name) === normalize(row["Variant Name"] || row.Variant));
      if (!variant) continue;
      const sectionName = String(row.Section || "General").trim() || "General";
      let section = variant.specifications.find(s => s.section === sectionName);
      if (!section) { section = { section: sectionName, items: [] }; variant.specifications.push(section); }
      const label = String(row.Specification || row.Spec || "").trim();
      if (label) section.items.push({ label, value: String(row.Value ?? "") });
    }
    return variants.map(v => {
      const old = existingVariants.find(x => normalize(x.name) === normalize(v.name));
      return { ...old, ...v, specifications: v.specifications.length ? v.specifications : (old?.specifications || []) };
    });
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
    if (variants.some(v => !String(v.name || "").trim())) { setError("Har variant ka name required hai."); return; }
    setSaving(true); setError(""); setMessage("");
    try {
      const variantsToSave = variants.map(variant => ({ ...variant, colors: (Array.isArray(variant.colors) ? variant.colors : []).map(color => String(color || "").trim()).filter(Boolean) }));
      await base44.entities.Car.update(selected.id, { variants: variantsToSave });
      setVariants(variantsToSave);
      setCars(current => current.map(car => car.id === selected.id ? { ...car, variants: clone(variantsToSave) } : car));
      setMessage("Car variants and specifications saved successfully.");
    } catch (e) { setError(e.message || "Unable to save variants."); }
    finally { setSaving(false); }
  };
  const uploadExcel = async file => {
    if (!file || !selected) return;
    setUploading(true); setError(""); setMessage("");
    try {
      const parsed = await parseWorkbook(file, variants, selected.name);
      setVariants(parsed);
      setActiveVariant(0);
      setMessage(parsed.length + " variants Excel se load ho gaye. Save button dabakar car model mein save karein.");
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
            <span className="min-w-0"><span className="block truncate text-sm font-semibold">{car.name}</span><span className="block truncate text-xs text-muted-foreground">{car.brand} · {(car.variants||[]).length} variants</span></span>
          </button>)}
          {!filtered.length && <p className="p-4 text-center text-sm text-muted-foreground">No car models found. Add a main car in Cars tab first.</p>}
        </div>
      </aside>
      <div className="min-w-0 space-y-4">
        {selected ? <>
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-hairline bg-card p-4">
            <img src={selected.image_url || selected.gallery?.[0] || ""} alt={selected.name} className="h-20 w-28 rounded-lg object-cover"/>
            <div className="min-w-0 flex-1"><p className="text-xs uppercase tracking-wider text-primary">{selected.brand}</p><h3 className="text-lg font-bold">{selected.name}</h3><p className="text-xs text-muted-foreground">{variants.length} variants</p></div>
            <button onClick={downloadTemplate} className="btn-ghost flex items-center gap-2 px-3 py-2 text-xs"><FileDown className="h-4 w-4"/> Download Excel Format</button>
            <label className="btn-ghost flex cursor-pointer items-center gap-2 px-3 py-2 text-xs"><Upload className="h-4 w-4"/>{uploading?"Reading Excel...":"Upload Excel"}<input type="file" accept=".xlsx,.xls" className="hidden" disabled={uploading} onChange={e=>{uploadExcel(e.target.files?.[0]);e.target.value="";}}/></label>
            <button onClick={addVariant} className="btn-ghost flex items-center gap-1 px-3 py-2 text-xs"><Plus className="h-4 w-4"/> Add Variant</button>
            <button onClick={save} disabled={saving} className="btn-showcardetail flex items-center gap-2 px-4 py-2 text-xs">{saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4"/>} Save</button>
          </div>
          <div className="flex flex-wrap gap-2 border-b border-hairline pb-3">
            {variants.map((variant,index)=><div key={index} className={`flex items-center gap-1 rounded-lg border px-2 py-1 ${activeVariant===index?"border-primary bg-primary/10 text-primary":"border-hairline text-muted-foreground"}`}><button type="button" onClick={()=>setActiveVariant(index)} className={`px-2 py-1 text-sm ${variant.is_visible===false?"line-through opacity-60":""}`}>{variant.name || "New Variant"}</button><button type="button" title={variant.is_visible===false?"Show variant on website":"Hide variant from website"} aria-label={variant.is_visible===false?"Show variant":"Hide variant"} onClick={()=>toggleVariantVisibility(index)} className="rounded p-1 hover:bg-secondary">{variant.is_visible===false?<EyeOff className="h-4 w-4"/>:<Eye className="h-4 w-4"/>}</button></div>)}
          </div>
          {variants[activeVariant] && <div className="space-y-4 rounded-xl border border-hairline bg-card p-4">
            <div className="flex items-center justify-between"><h4 className="font-semibold">{variants[activeVariant].name || "Variant Details"}</h4><button onClick={()=>removeVariant(activeVariant)} className="text-xs text-red-500"><Trash2 className="mr-1 inline h-4 w-4"/>Remove Variant</button></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {["name","price","fuel_type","transmission","mileage","engine","power","torque"].map(field=><label key={field} className="text-xs text-muted-foreground">{({name:"Variant Name",price:"Price (₹)",fuel_type:"Fuel Type",transmission:"Transmission",mileage:"Mileage",engine:"Engine",power:"Power",torque:"Torque"})[field]}<input type={field==="price"?"number":"text"} value={variants[activeVariant][field] ?? ""} onChange={e=>updateVariant(activeVariant,{[field]:e.target.value})} className="mt-1 w-full border border-hairline bg-background px-3 py-2 text-sm"/></label>)}
            </div>
            <label className="block text-xs text-muted-foreground">Variant Colours (comma-separated)<input value={(variants[activeVariant].colors || []).join(", ")} onChange={e=>updateVariant(activeVariant,{colors:e.target.value.split(",").map(x=>x.trim())})} placeholder="Pearl Arctic White, Splendid Silver, Magma Grey" className="mt-1 w-full border border-hairline bg-background px-3 py-2 text-sm"/></label>
            <div className="flex items-center justify-between"><h4 className="font-semibold">Variant Specifications</h4><button onClick={()=>addSection(activeVariant)} className="btn-ghost px-3 py-2 text-xs"><Plus className="mr-1 inline h-4 w-4"/>Add Section</button></div>
            {(variants[activeVariant].specifications||[]).map((section,si)=><div key={si} className="rounded-lg border border-hairline">
              <div className="flex items-center gap-2 border-b border-hairline p-3"><input value={section.section||""} onChange={e=>updateSection(activeVariant,si,{section:e.target.value})} className="min-w-0 flex-1 bg-transparent text-sm font-semibold" placeholder="Section name"/><button onClick={()=>updateVariant(activeVariant,{specifications:variants[activeVariant].specifications.filter((_,i)=>i!==si)})} className="text-red-500"><Trash2 className="h-4 w-4"/></button></div>
              {(section.items||[]).map((item,ii)=><div key={ii} className="grid gap-2 border-b border-hairline p-3 sm:grid-cols-2"><input value={item.label||""} onChange={e=>updateItem(activeVariant,si,ii,{label:e.target.value})} placeholder="Specification" className="border border-hairline bg-background px-3 py-2 text-sm"/><div className="flex gap-2"><input value={item.value??""} onChange={e=>updateItem(activeVariant,si,ii,{value:e.target.value})} placeholder="Value" className="min-w-0 flex-1 border border-hairline bg-background px-3 py-2 text-sm"/><button onClick={()=>updateSection(activeVariant,si,{items:section.items.filter((_,i)=>i!==ii)})} className="text-red-500"><Trash2 className="h-4 w-4"/></button></div></div>)}
              <button onClick={()=>addItem(activeVariant,si)} className="p-3 text-xs text-primary"><Plus className="mr-1 inline h-3 w-3"/>Add Specification</button>
            </div>)}
          </div>}
          {!variants.length && <div className="rounded-xl border border-dashed border-hairline p-10 text-center"><CarFront className="mx-auto mb-2 h-8 w-8 text-muted-foreground"/><p className="text-sm text-muted-foreground">No variants yet. Upload an Excel file or add the first variant.</p></div>}
        </> : <p className="rounded-xl border border-dashed border-hairline p-10 text-center text-sm text-muted-foreground">Select a car model to manage variants.</p>}
      </div>
    </div>
  </div>;
}
