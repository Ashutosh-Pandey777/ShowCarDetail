import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import AdminModal, { Field, TextInput, TextArea, Select, toList } from "@/components/admin/AdminModal";

const EMPTY = {
  name: "", brand: "", brand_slug: "", generation: "", condition: "", body_type: "SUV", fuel_type: "Petrol",
  transmission: "Manual", price: "", max_price: "", on_road_price: "", mileage: "", engine: "",
  power: "", torque: "", seating: "", boot_space: "", safety_rating: "",
  launch_year: "", range_km: "", image_url: "", gallery: "", city: "", description: "",
  colors: "", color_images: {}, features: "", tags: "", is_popular: false,
};


function formatPrice(amount) {
  const value = Number(amount) || 0;
  if (value >= 100000) {
    const lakhs = value / 100000;
    const label = Number.isInteger(lakhs) ? String(lakhs) : lakhs.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
    return `₹${label} Lakh`;
  }
  return `₹${value.toLocaleString("en-IN")}`;
}

function formatPriceRange(minimum, maximum) {
  const min = Number(minimum) || 0;
  const max = Number(maximum) || min;
  if (!min && !max) return "—";
  return min === max ? formatPrice(min) : `${formatPrice(min)} – ${formatPrice(max)}`;
}

export default function CarManager() {
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [galleryFiles, setGalleryFiles] = useState([]);
  const [colorImageFiles, setColorImageFiles] = useState({});
  const [formError, setFormError] = useState("");

  const load = async () => {
    const rows = await base44.entities.Car.list("-created_date", 500);
    // Legacy variant records are managed under their parent model in Car Specifications.
    setItems((Array.isArray(rows) ? rows : []).filter(car => !car.model_name || String(car.name || "").trim().toLowerCase() === String(car.model_name || "").trim().toLowerCase()));
  };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    const minPrice = Number(editing.price) || 0;
    const maxPrice = Number(editing.max_price) || minPrice;
    if (maxPrice < minPrice) {
      setFormError("Maximum price minimum price se kam nahi ho sakta.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      let imageUrl = editing.image_url;
      let galleryUrls = toList(editing.gallery);
      if (imageFile) {
        const uploaded = await base44.integrations.Core.UploadFile({ file: imageFile });
        imageUrl = uploaded.file_url;
      }
      for (const file of galleryFiles) {
        const uploaded = await base44.integrations.Core.UploadFile({ file });
        galleryUrls.push(uploaded.file_url);
      }
      // If the admin uploads gallery photos but no cover photo, use the first
      // gallery photo as the vehicle's primary card image.
      if (!imageUrl && galleryUrls.length) imageUrl = galleryUrls[0];
      const { model_name, ...vehicleFields } = editing;
      const colorImages = { ...(editing.color_images || editing.colorImages || {}) };
      for (const [colorName, file] of Object.entries(colorImageFiles)) {
        if (!file) continue;
        const uploaded = await base44.integrations.Core.UploadFile({ file });
        colorImages[colorName] = uploaded.file_url;
      }
      const data = { ...vehicleFields, image_url: imageUrl, gallery: galleryUrls, color_images: colorImages,
        price: minPrice,
        max_price: maxPrice,
        condition: editing.condition || "",
        on_road_price: Number(editing.on_road_price) || undefined,
        seating: editing.seating ? Number(editing.seating) : undefined,
        safety_rating: editing.safety_rating ? Number(editing.safety_rating) : undefined,
        launch_year: editing.launch_year ? Number(editing.launch_year) : undefined,
        range_km: editing.range_km ? Number(editing.range_km) : undefined,
        colors: toList(editing.colors),
        features: toList(editing.features),
        tags: toList(editing.tags),
      };
      if (editing.id) await base44.entities.Car.update(editing.id, data);
      else await base44.entities.Car.create(data);
      setEditing(null);
      setImageFile(null);
      setGalleryFiles([]);
      setColorImageFiles({});
      await load();
    } catch (err) {
      setFormError(err.message || "Unable to save vehicle. Please try again.");
    } finally { setSaving(false); }
  };

  const remove = async (id) => {
    if (!confirm("Delete this vehicle?")) return;
    await base44.entities.Car.delete(id);
    load();
  };

  if (!items) return <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading text-xl font-semibold">Vehicles ({items.length})</h2>
        <button onClick={() => { setImageFile(null); setGalleryFiles([]); setColorImageFiles({}); setFormError(""); setEditing({ ...EMPTY }); }} className="btn-showcardetail py-2 px-4 text-xs">
          <Plus className="w-4 h-4" /> Add Car Model
        </button>
      </div>

      <div className="overflow-x-auto scrollbar-thin border border-hairline">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="bg-secondary text-muted-foreground text-xs uppercase tracking-widest">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Image</th>
              <th className="text-left px-4 py-3 font-medium">Vehicle</th>
              <th className="text-left px-4 py-3 font-medium">Type</th>
              <th className="text-left px-4 py-3 font-medium">Fuel</th>
              <th className="text-right px-4 py-3 font-medium">Price Range</th>
              <th className="text-right px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id} className="border-t border-hairline hover:bg-secondary/40">
                <td className="px-4 py-3"><div className="h-14 w-20 overflow-hidden rounded-md border border-hairline bg-secondary"><img key={String(c.id) + ":" + String(c.image_url || "")} src={String(c.image_url || "").trim() || toList(c.gallery)[0] || "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=240"} alt={c.brand+" "+c.name} loading="lazy" className="block h-full w-full object-cover" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=240"; }} /></div></td>
                <td className="px-4 py-3">
                  <div className="font-medium">{c.name}</div>
                  <div className="text-xs text-muted-foreground">{c.brand}</div>
                </td>
                <td className="px-4 py-3">{c.body_type || c.vehicle_type || c.type || "—"}</td>
                <td className="px-4 py-3">{c.fuel_type}</td>
                <td className="px-4 py-3 text-right font-mono-data">{formatPriceRange(c.price, c.max_price)}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <button onClick={() => { setImageFile(null); setGalleryFiles([]); setColorImageFiles({}); setFormError(""); setEditing({ ...c, body_type: c.body_type || c.vehicle_type || c.type || "", color_images: c.color_images || c.colorImages || {}, gallery: toList(c.gallery).join(", "), colors: (c.colors || []).join(", "), features: (c.features || []).join(", "), tags: (c.tags || []).join(", ") }); }} className="p-1.5 text-muted-foreground hover:text-primary"><Pencil className="w-4 h-4" /></button>
                    <button onClick={() => remove(c.id)} className="p-1.5 text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No vehicles yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <AdminModal title={editing.id ? "Edit Vehicle" : "Add Vehicle"} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Vehicle / Variant Name"><TextInput required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
              <Field label="Brand"><TextInput required value={editing.brand} onChange={(e) => setEditing({ ...editing, brand: e.target.value })} /></Field>
              <Field label="Show in"><Select value={editing.condition || ""} onChange={(e) => setEditing({ ...editing, condition: e.target.value })}><option value="">Select</option>{["New","Used","Upcoming"].map((o) => <option key={o} value={o}>{o}</option>)}</Select></Field>
              <Field label="Brand slug"><TextInput value={editing.brand_slug} onChange={(e) => setEditing({ ...editing, brand_slug: e.target.value })} /></Field>
              <Field label="Generation (e.g. 2022–Present)"><TextInput value={editing.generation || ""} onChange={(e) => setEditing({ ...editing, generation: e.target.value })} /></Field>
              <Field label="City"><TextInput value={editing.city} onChange={(e) => setEditing({ ...editing, city: e.target.value })} /></Field>
              <Field label="Body type"><Select value={editing.body_type} onChange={(e) => setEditing({ ...editing, body_type: e.target.value })}>{["SUV","Compact SUV","Hatchback","Sedan","Compact Sedan","Coupe","Convertible","MUV","Luxury","Pickup","Minivan"].map((o) => <option key={o}>{o}</option>)}</Select></Field>
              <Field label="Fuel type"><Select value={editing.fuel_type} onChange={(e) => setEditing({ ...editing, fuel_type: e.target.value })}>{["Petrol","Diesel","Electric","Hybrid","CNG"].map((o) => <option key={o}>{o}</option>)}</Select></Field>
              <Field label="Transmission"><Select value={editing.transmission} onChange={(e) => setEditing({ ...editing, transmission: e.target.value })}>{["Manual","Automatic"].map((o) => <option key={o}>{o}</option>)}</Select></Field>
              <Field label="Minimum Price (₹)"><TextInput type="number" min="0" required placeholder="e.g. 700000" value={editing.price ?? ""} onChange={(e) => setEditing({ ...editing, price: e.target.value })} /></Field>
              <Field label="Maximum Price (₹)"><TextInput type="number" min="0" required placeholder="e.g. 1000000" value={editing.max_price ?? editing.price ?? ""} onChange={(e) => setEditing({ ...editing, max_price: e.target.value })} /></Field>
              <Field label="On-road price (₹)"><TextInput type="number" value={editing.on_road_price} onChange={(e) => setEditing({ ...editing, on_road_price: e.target.value })} /></Field>
              <Field label="Mileage"><TextInput value={editing.mileage} onChange={(e) => setEditing({ ...editing, mileage: e.target.value })} /></Field>
              <Field label="Engine"><TextInput value={editing.engine} onChange={(e) => setEditing({ ...editing, engine: e.target.value })} /></Field>
              <Field label="Power"><TextInput value={editing.power} onChange={(e) => setEditing({ ...editing, power: e.target.value })} /></Field>
              <Field label="Torque"><TextInput value={editing.torque} onChange={(e) => setEditing({ ...editing, torque: e.target.value })} /></Field>
              <Field label="Seating"><TextInput type="number" value={editing.seating} onChange={(e) => setEditing({ ...editing, seating: e.target.value })} /></Field>
              <Field label="Boot space"><TextInput value={editing.boot_space} onChange={(e) => setEditing({ ...editing, boot_space: e.target.value })} /></Field>
              <Field label="Safety rating (0-5)"><TextInput type="number" step="0.1" value={editing.safety_rating} onChange={(e) => setEditing({ ...editing, safety_rating: e.target.value })} /></Field>
              <Field label="Launch year"><TextInput type="number" value={editing.launch_year} onChange={(e) => setEditing({ ...editing, launch_year: e.target.value })} /></Field>
              <Field label="Range (km)"><TextInput type="number" value={editing.range_km} onChange={(e) => setEditing({ ...editing, range_km: e.target.value })} /></Field>
              <Field label="Image URL"><TextInput value={editing.image_url || ""} onChange={(e) => setEditing({ ...editing, image_url: e.target.value })} /></Field>
              {(String(editing.image_url || "").trim() || toList(editing.gallery)[0]) && <div className="sm:col-span-2"><span className="mb-2 block text-xs text-muted-foreground">Current cover image preview</span><div className="h-44 w-full overflow-hidden rounded-lg border border-hairline bg-secondary"><img key={String(editing.id || "new") + ":" + String(editing.image_url || "")} src={String(editing.image_url || "").trim() || toList(editing.gallery)[0]} alt={editing.brand+" "+editing.name} className="h-full w-full object-contain" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.style.display = "none"; }} /></div></div>}
              <Field label="Upload cover image"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setImageFile(e.target.files?.[0] || null)} className="w-full text-sm file:mr-3 file:px-3 file:py-2 file:border file:border-hairline file:bg-secondary file:text-foreground" />{imageFile && <span className="text-xs text-muted-foreground">{imageFile.name}</span>}</Field>
              <Field label="Gallery image URLs (comma-separated)"><TextArea value={editing.gallery || ""} onChange={(e) => setEditing({ ...editing, gallery: e.target.value })} /></Field>
              <Field label="Upload gallery images"><input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setGalleryFiles(Array.from(e.target.files || []))} className="w-full text-sm file:mr-3 file:px-3 file:py-2 file:border file:border-hairline file:bg-secondary file:text-foreground" />{galleryFiles.length > 0 && <span className="text-xs text-muted-foreground">{galleryFiles.length} image(s) selected</span>}</Field>
            </div>
            <Field label="Colors (comma-separated)"><TextInput value={editing.colors} onChange={(e) => setEditing({ ...editing, colors: e.target.value })} /></Field>
            {toList(editing.colors).length > 0 && <div className="space-y-3 rounded-lg border border-hairline p-4">
              <div><p className="text-sm font-semibold">Colour-wise car images</p><p className="text-xs text-muted-foreground">Har colour ke liye usi model ki matching car image upload karein. Selected image website par us colour ke swatch par click karne se dikhegi.</p></div>
              {toList(editing.colors).map((color) => <div key={color} className="grid gap-2 sm:grid-cols-[1fr_1fr] sm:items-center">
                <div><p className="text-sm font-medium">{color}</p>{(colorImageFiles[color] || editing.color_images?.[color]) && <p className="text-xs text-emerald-700">{colorImageFiles[color]?.name || "Image already uploaded"}</p>}</div>
                <div className="space-y-2"><TextInput value={String((editing.color_images || editing.colorImages || {})[color] || "")} placeholder="Image URL / link paste karein" onChange={(e) => setEditing(current => ({ ...current, color_images: { ...(current.color_images || current.colorImages || {}), [color]: e.target.value } }))} /><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setColorImageFiles(current => ({ ...current, [color]: e.target.files?.[0] || null }))} className="w-full text-xs file:mr-2 file:px-2 file:py-1.5 file:border file:border-hairline file:bg-secondary file:text-foreground" /></div>
              </div>)}
            </div>}
            <Field label="Features (comma-separated)"><TextInput value={editing.features} onChange={(e) => setEditing({ ...editing, features: e.target.value })} /></Field>
            <Field label="Tags (comma-separated)"><TextInput value={editing.tags} onChange={(e) => setEditing({ ...editing, tags: e.target.value })} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(editing.is_popular)} onChange={(e) => setEditing({ ...editing, is_popular: e.target.checked })} /> Feature this vehicle in Popular New Cars (when condition is New)</label>
            <Field label="Description"><TextArea value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
            {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-ghost py-2 px-4 text-xs">Cancel</button>
              <button type="submit" disabled={saving} className="btn-showcardetail py-2 px-4 text-xs">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
              </button>
            </div>
          </form>
        </AdminModal>
      )}
    </div>
  );
}