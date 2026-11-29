import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Plus, Trash2, Save, Loader2, Search, Download, CarFront, ChevronDown, ChevronUp } from "lucide-react";
import { loadBrezzaSpecificationData } from "@/data/brezzaSpecificationData";

const IMAGE = "https://imgd.aeplcdn.com/1920x1080/n/cw/ec/107543/brezza-exterior-front-view.jpeg?isig=0&q=80";
const normalize = value => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const clone = value => JSON.parse(JSON.stringify(value || []));

export default function CarSpecificationManager() {
  const [cars, setCars] = useState(null);
  const [selectedId, setSelectedId] = useState("");
  const [sections, setSections] = useState([]);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [collapsed, setCollapsed] = useState({});

  const load = async () => {
    const rows = await base44.entities.Car.list("-created_date", 500);
    const safe = Array.isArray(rows) ? rows : [];
    setCars(safe);
    if (!selectedId && safe.length) {
      setSelectedId(safe[0].id);
      setSections(clone(safe[0].specifications));
    }
    return safe;
  };
  useEffect(() => { load().catch(e => setError(e.message || "Unable to load cars.")); }, []);

  const selected = cars?.find(car => car.id === selectedId) || null;
  const filtered = useMemo(() => (cars || []).filter(car =>
    normalize([car.brand, car.name].join(" ")).includes(normalize(search))
  ), [cars, search]);

  const chooseCar = car => {
    setSelectedId(car.id);
    setSections(clone(car.specifications));
    setMessage("");
    setError("");
  };

  const updateSection = (sectionIndex, patch) =>
    setSections(current => current.map((section, index) => index === sectionIndex ? { ...section, ...patch } : section));
  const updateRow = (sectionIndex, rowIndex, patch) =>
    setSections(current => current.map((section, index) => index !== sectionIndex ? section : {
      ...section, items: (section.items || []).map((item, row) => row !== rowIndex ? item : { ...item, ...patch })
    }));
  const addSection = () => setSections(current => [...current, { section: "New Section", items: [] }]);
  const addRow = index => setSections(current => current.map((section, i) => i === index
    ? { ...section, items: [...(section.items || []), { label: "New specification", value: "" }] } : section));
  const removeSection = index => setSections(current => current.filter((_, i) => i !== index));
  const removeRow = (sectionIndex, rowIndex) => setSections(current => current.map((section, i) => i !== sectionIndex ? section : {
    ...section, items: section.items.filter((_, row) => row !== rowIndex)
  }));

  const save = async () => {
    if (!selected) return;
    setSaving(true); setError(""); setMessage("");
    try {
      await base44.entities.Car.update(selected.id, { specifications: sections });
      setCars(current => current.map(car => car.id === selected.id ? { ...car, specifications: clone(sections) } : car));
      setMessage("Specifications saved successfully.");
    } catch (e) { setError(e.message || "Unable to save specifications."); }
    finally { setSaving(false); }
  };

  const importBrezza = async () => {
    setImporting(true); setError(""); setMessage("");
    try {
      const data = await loadBrezzaSpecificationData();
      const existing = await base44.entities.Car.list("-created_date", 500);
      const currentCars = Array.isArray(existing) ? existing : [];
      const imported = [];
      for (const variant of data.variants) {
        const variantKey = normalize(variant.name.replace("Maruti Suzuki ", ""));
        const found = currentCars.find(car => normalize(car.brand).includes("maruti") &&
          normalize(car.name).includes("brezza") &&
          (normalize(car.name).includes(normalize(variant.name.split(" ")[1])) ||
           normalize(car.name) === variantKey));
        const specs = variant.specifications || [];
        const getValue = label => {
          for (const section of specs) {
            const row = section.items?.find(item => normalize(item.label).startsWith(normalize(label)));
            if (row?.value) return row.value;
          }
          return "";
        };
        const payload = {
          brand: "Maruti Suzuki",
          name: variant.name.replace("Maruti Suzuki ", ""),
          model_name: "Brezza",
          condition: "New",
          body_type: "SUV",
          fuel_type: "Petrol",
          transmission: "Manual",
          price: Number(variant.price) || 0,
          engine: getValue("Engine"),
          mileage: getValue("Mileage"),
          power: getValue("Max Power"),
          torque: getValue("Max Torque"),
          image_url: found?.image_url || variant.image_url || IMAGE,
          gallery: found?.gallery?.length ? found.gallery : [variant.image_url || IMAGE],
          specifications: specs,
          description: data.overview || "",
          tags: found?.tags || [],
          active: found?.active !== false
        };
        if (found) {
          await base44.entities.Car.update(found.id, payload);
          imported.push({ ...found, ...payload });
        } else {
          const created = await base44.entities.Car.create(payload);
          imported.push(created);
        }
      }
      const refreshed = await base44.entities.Car.list("-created_date", 500);
      setCars(Array.isArray(refreshed) ? refreshed : [...currentCars, ...imported]);
      const first = (Array.isArray(refreshed) ? refreshed : imported).find(car =>
        normalize(car.brand).includes("maruti") && normalize(car.name).includes("brezza") && normalize(car.name).includes("lxi")
      );
      if (first) { setSelectedId(first.id); setSections(clone(first.specifications)); }
      setMessage("Brezza ke 4 variants aur unki Excel specifications import ho gayi hain. Existing matching records update hue hain; duplicates create nahi kiye gaye.");
    } catch (e) { setError(e.message || "Brezza specifications import nahi ho payi."); }
    finally { setImporting(false); }
  };

  if (!cars) return <Loader2 className="h-5 w-5 animate-spin" />;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-semibold">Car Specifications</h2><p className="mt-1 text-sm text-muted-foreground">Har car aur variant ke specifications yahan manage karein.</p></div>
      <button onClick={importBrezza} disabled={importing} className="btn-showcardetail flex items-center gap-2 px-4 py-2 text-xs">
        {importing ? <Loader2 className="h-4 w-4 animate-spin"/> : <Download className="h-4 w-4"/>}
        Import Brezza Excel Data
      </button>
    </div>
    {message && <p className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
    {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="rounded-xl border border-hairline bg-card p-3">
        <div className="relative mb-3"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search car / variant" className="w-full border border-hairline bg-background py-2 pl-9 pr-3 text-sm"/></div>
        <div className="max-h-[620px] space-y-1 overflow-y-auto">
          {filtered.map(car=><button key={car.id} onClick={()=>chooseCar(car)} className={`flex w-full items-center gap-3 rounded-lg p-2 text-left ${selectedId===car.id?"bg-primary/10 text-primary":"hover:bg-secondary"}`}>
            <img src={car.image_url || car.gallery?.[0] || IMAGE} alt="" className="h-12 w-16 rounded object-cover"/>
            <span className="min-w-0"><span className="block truncate text-sm font-semibold">{car.name}</span><span className="block truncate text-xs text-muted-foreground">{car.brand} · {(car.specifications||[]).length} sections</span></span>
          </button>)}
          {!filtered.length && <p className="p-4 text-center text-sm text-muted-foreground">No cars found.</p>}
        </div>
      </aside>
      <div className="min-w-0 space-y-4">
        {selected ? <>
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-hairline bg-card p-4">
            <img src={selected.image_url || selected.gallery?.[0] || IMAGE} alt={selected.name} className="h-20 w-28 rounded-lg object-cover"/>
            <div className="min-w-0 flex-1"><p className="text-xs uppercase tracking-wider text-primary">{selected.brand}</p><h3 className="text-lg font-bold">{selected.name}</h3><p className="text-xs text-muted-foreground">{selected.specifications?.reduce((n,s)=>n+(s.items?.length||0),0)||0} specification fields</p></div>
            <button onClick={addSection} className="btn-ghost flex items-center gap-1 px-3 py-2 text-xs"><Plus className="h-4 w-4"/> Add Section</button>
            <button onClick={save} disabled={saving} className="btn-showcardetail flex items-center gap-2 px-4 py-2 text-xs">{saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4"/>} Save</button>
          </div>
          {sections.map((section, sectionIndex)=><div key={sectionIndex} className="overflow-hidden rounded-xl border border-hairline bg-card">
            <div className="flex flex-wrap items-center gap-2 border-b border-hairline p-3">
              <input value={section.section||""} onChange={e=>updateSection(sectionIndex,{section:e.target.value})} className="min-w-0 flex-1 bg-transparent text-sm font-bold outline-none" placeholder="Section name"/>
              <span className="text-xs text-muted-foreground">{section.items?.length||0} fields</span>
              <button onClick={()=>addRow(sectionIndex)} className="btn-ghost flex items-center gap-1 px-2 py-1 text-xs"><Plus className="h-3 w-3"/> Add field</button>
              <button onClick={()=>setCollapsed(s=>({...s,[sectionIndex]:!s[sectionIndex]}))} className="p-1 text-muted-foreground">{collapsed[sectionIndex]?<ChevronDown className="h-4 w-4"/>:<ChevronUp className="h-4 w-4"/>}</button>
              <button onClick={()=>removeSection(sectionIndex)} title="Remove section" className="p-1 text-red-500"><Trash2 className="h-4 w-4"/></button>
            </div>
            {!collapsed[sectionIndex] && <div className="divide-y divide-hairline">
              {(section.items||[]).map((item,rowIndex)=><div key={rowIndex} className="grid gap-2 p-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)_32px]">
                <input value={item.label||""} onChange={e=>updateRow(sectionIndex,rowIndex,{label:e.target.value})} placeholder="Specification name" className="w-full border border-hairline bg-background px-3 py-2 text-sm"/>
                <textarea rows={2} value={item.value??""} onChange={e=>updateRow(sectionIndex,rowIndex,{value:e.target.value})} placeholder="Value for this variant" className="w-full resize-y border border-hairline bg-background px-3 py-2 text-sm"/>
                <button onClick={()=>removeRow(sectionIndex,rowIndex)} title="Remove field" className="flex items-center justify-center text-red-500"><Trash2 className="h-4 w-4"/></button>
              </div>)}
              {!section.items?.length && <p className="p-4 text-sm text-muted-foreground">No fields in this section.</p>}
            </div>}
          </div>)}
          {!sections.length && <div className="rounded-xl border border-dashed border-hairline p-10 text-center"><CarFront className="mx-auto mb-2 h-8 w-8 text-muted-foreground"/><p className="text-sm text-muted-foreground">No specifications added. Add a section to begin.</p></div>}
        </> : <p className="rounded-xl border border-dashed border-hairline p-10 text-center text-sm text-muted-foreground">Select a car to manage its specifications.</p>}
      </div>
    </div>
  </div>;
}
