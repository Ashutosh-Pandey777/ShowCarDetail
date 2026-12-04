import React,{useEffect,useState} from 'react';
import {base44} from '@/api/base44Client';
import {Loader2,Upload,Trash2,Eye,EyeOff} from 'lucide-react';
import {Image} from '@/components/ui/image';
export default function CategoryImageManager({entity,title,category}) {
 const [items,setItems]=useState(null),[file,setFile]=useState(null),[caption,setCaption]=useState(''),[section,setSection]=useState('Featured'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const load=async()=>setItems(await base44.entities[entity].list('-created_date',300));
 useEffect(()=>{load().catch(()=>setItems([]));},[entity]);
 const upload=async e=>{e.preventDefault();if(!file)return;setBusy(true);setError('');try{
  const typeMap={'Bike':'bike','Scooty':'scooter','Electric Vehicle':'electric-vehicle','Commercial Vehicle':'commercial-vehicle'};
  const entityType=typeMap[category]||'gallery';
  const record=await base44.entities[entity].create({title:caption||file.name,image_url:'',section,category,active:true});
  const {file_url}=await base44.integrations.Core.UploadFile({file,entityType,entityId:record.id,imageType:'gallery'});
  await base44.entities[entity].update(record.id,{image_url:file_url});
  setCaption('');setFile(null);await load();
 }catch(err){setError(err.message||'Upload failed')}finally{setBusy(false)}};
 const toggle=async x=>{await base44.entities[entity].update(x.id,{active:!x.active});await load()};
 const remove=async id=>{if(confirm('Delete this image?')){await base44.entities[entity].delete(id);await load()}};
 if(!items)return <Loader2 className="animate-spin"/>;
 return <div><h2 className="mb-4 font-heading text-xl font-semibold">{title} ({items.length})</h2><form onSubmit={upload} className="mb-6 flex flex-col gap-3 border border-hairline bg-gunmetal p-4 sm:flex-row sm:items-end"><FieldShim label="Image title"><input className="w-full bg-obsidian p-2 text-sm" value={caption} onChange={e=>setCaption(e.target.value)} placeholder="Image title"/></FieldShim><FieldShim label="Section"><select className="w-full bg-obsidian p-2 text-sm" value={section} onChange={e=>setSection(e.target.value)}>{['Featured','Popular','Brands','Categories','Gallery','Banner'].map(v=><option key={v}>{v}</option>)}</select></FieldShim><FieldShim label="Image file"><input type="file" accept="image/*" onChange={e=>setFile(e.target.files?.[0]||null)}/></FieldShim><button disabled={!file||busy} className="btn-showcardetail px-4 py-2 text-xs">{busy?<Loader2 className="animate-spin"/>:<Upload size={15}/>} Upload</button></form>{error&&<p className="mb-3 text-sm text-destructive">{error}</p>}<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{items.map(x=><article key={x.id} className="border border-hairline bg-gunmetal"><div className="aspect-[4/3] bg-obsidian"><Image src={x.image_url} alt={x.title} fittingType="fill" className="h-full w-full"/></div><div className="flex items-center justify-between gap-2 p-2"><div className="min-w-0"><b className="block truncate text-sm">{x.title}</b><small>{x.section}</small></div><div className="flex"><button onClick={()=>toggle(x)} className="p-1">{x.active?<Eye size={16}/>:<EyeOff size={16}/>}</button><button onClick={()=>remove(x.id)} className="p-1"><Trash2 size={16}/></button></div></div></article>)}</div>{!items.length&&<p className="py-8 text-center text-sm text-muted-foreground">No category images uploaded yet.</p>}</div>;
}
function FieldShim({label,children}){return <label className="min-w-0 flex-1"><span className="mb-1 block text-xs text-muted-foreground">{label}</span>{children}</label>}
