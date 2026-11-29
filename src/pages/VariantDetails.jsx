import React,{useEffect,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {ArrowLeft} from 'lucide-react';
import {base44} from '@/api/base44Client';
import CarPhoto from '@/components/CarPhoto';

const BREZZA_COLOUR_IMAGES = {
  "Pearl Arctic White": "https://asset.autocarindia.com/static/image-galleries/images/20260725_080934_3ba2bbfc.jpg?fm=auto&q=75&w=728",
  "Splendid Silver": "https://asset.autocarindia.com/static/image-galleries/images/20260725_081000_d6770866.jpg?fm=auto&q=75&w=728",
  "Magma Grey": "https://asset.autocarindia.com/static/image-galleries/images/20260725_081005_31aeec63.jpg?fm=auto&q=75&w=728",
  "Bluish Black": "https://asset.autocarindia.com/static/image-galleries/images/20260725_080950_6aa2a43e.jpg?fm=auto&q=75&w=728",
  "Sizzling Red": "https://www.v3cars.com/media/model-imgs/007242Sizzling%20Red.webp",
  "Sizzling Red with Bluish Black Roof": "https://asset.autocarindia.com/static/image-galleries/images/20260725_080830_9a8e89b7.jpg?fm=auto&q=75&w=728",
  "Lustrous Beige": "https://asset.autocarindia.com/static/image-galleries/images/20260725_080928_f1c6a9f7.jpg?fm=auto&q=75&w=728",
  "Vivacious Orange": "https://asset.autocarindia.com/static/image-galleries/images/20260725_080942_03b77669.jpg?fm=auto&q=75&w=728",
  "Lustrous Beige with Bluish Black Roof": "https://asset.autocarindia.com/static/image-galleries/images/20260725_081024_3ce206da.jpg?fm=auto&q=75&w=728",
  "Pearl Arctic White with Bluish Black Roof": "https://asset.autocarindia.com/static/image-galleries/images/20260725_081029_36f0fcf1.jpg?fm=auto&q=75&w=728"
};
const colourImageFor = (name) => BREZZA_COLOUR_IMAGES[String(name || "").trim()] || "";

export default function VariantDetails(){
 const {id,index}=useParams(); const [car,setCar]=useState(null); const [loading,setLoading]=useState(true); const [selectedColor,setSelectedColor]=useState(0);
 useEffect(()=>{base44.entities.Car.get(id).then(setCar).catch(()=>setCar(null)).finally(()=>setLoading(false))},[id]);
 if(loading)return <div className="p-16 text-center">Loading variant…</div>;
 const v=car?.variants?.[Number(index)]; if(!car||!v)return <div className="p-16 text-center">Variant not found. <Link to={'/car/'+id} className="text-sky-700">Back to car</Link></div>;
 const money=n=>Number(n)>0?'₹'+(Number(n)/100000).toFixed(2)+' Lakh':'Price on request';
 const basics=[['Fuel Type',v.fuel_type],['Transmission',v.transmission],['Mileage',v.mileage],['Engine',v.engine],['Power',v.power],['Torque',v.torque]];
 const colors=Array.isArray(v.colors)?v.colors:[];
 const colorImages={...BREZZA_COLOUR_IMAGES,...(car.color_images||car.colorImages||{}),...(v.color_images||v.colorImages||{})};
 const colorName=item=>typeof item==="string"?item:String(item?.name||"");
 const activeColor=colors[selectedColor];
 const activeColorName=colorName(activeColor);
 const activeColorImage=(typeof activeColor==="object"&&activeColor?.image_url)||colorImages[activeColorName]||colorImages[activeColorName.toLowerCase()]||colourImageFor(activeColorName)||car.image_url||car.gallery?.[0]||v.image_url||"";
 return <main className="min-h-screen bg-slate-50 px-4 py-7 text-slate-900"><div className="mx-auto max-w-6xl"><Link to={'/car/'+id+'#variants'} className="inline-flex items-center gap-2 text-sm text-slate-600"><ArrowLeft size={16}/> Back to all {car.name} variants</Link><header className="my-6"><p className="text-xs font-bold uppercase tracking-widest text-emerald-700">{car.brand} {car.name}</p><h1 className="mt-2 text-3xl font-extrabold">{v.name}</h1><p className="mt-2 text-slate-500">Complete variant details, features and specifications</p></header><section className="grid gap-6 rounded-2xl border bg-white p-5 shadow-sm md:grid-cols-2"><div className="flex min-h-64 items-center justify-center rounded-xl bg-slate-50"><CarPhoto car={{...car,image_url:car.image_url||car.gallery?.[0]||v.image_url}} alt={v.name} className="h-full max-h-80 w-full object-contain"/></div><div className="flex flex-col justify-center"><p className="text-sm font-semibold text-slate-500">Ex-showroom price</p><p className="mt-1 text-3xl font-extrabold">{money(v.price)}</p><div className="mt-5 grid grid-cols-2 gap-3">{basics.map(([k,val])=><div key={k} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{k}</p><p className="mt-1 font-semibold">{val||'—'}</p></div>)}</div><Link to={'/car/'+id+'/compare?variants='+index+','+Math.max(0,(car.variants||[]).findIndex((x,i)=>i!==Number(index)))} className="mt-5 inline-flex justify-center rounded-lg bg-orange-600 px-5 py-3 font-bold text-white">Compare this variant</Link></div></section>{colors.length>0&&<section className="mt-8"><ColourGallery title={v.name+" Colours"} colors={colors} selected={selectedColor} onSelect={setSelectedColor} image={activeColorImage} activeName={activeColorName}/></section>}<section className="mt-8"><h2 className="mb-4 text-2xl font-bold">Detailed Specifications & Features</h2>{(v.specifications||[]).length?(v.specifications||[]).map((s,i)=><div key={i} className="mb-4 overflow-hidden rounded-xl border bg-white"><h3 className="bg-slate-100 p-4 font-bold">{s.section}</h3>{(s.items||[]).map((x,j)=><div key={j} className="grid grid-cols-2 border-t p-4 text-sm"><span className="text-slate-500">{x.label}</span><span className="font-semibold">{x.value||'—'}</span></div>)}</div>):<p className="rounded-xl border bg-white p-5 text-sm text-slate-500">Variant specifications have not been added yet.</p>}</section><section className="mt-8"><h2 className="mb-4 text-2xl font-bold">Compare with other variants</h2><div className="grid gap-3 sm:grid-cols-2">{(car.variants||[]).map((other,i)=>i!==Number(index)&&<Link key={i} to={'/car/'+id+'/variant/'+i} className="rounded-xl border bg-white p-4 hover:border-emerald-600"><p className="font-bold text-sky-700">{other.name}</p><p className="mt-1 text-sm text-slate-600">{money(other.price)}</p></Link>)}</div></section></div></main>
}


function ColourGallery({title,colors,selected,onSelect,image,activeName}) {
 const hexFor=name=>{const n=String(name||"").toLowerCase();if(/white|pearl|ivory/.test(n))return "#f8f8f5";if(/silver/.test(n))return "#cbd0d5";if(/grey|gray/.test(n))return "#858585";if(/beige/.test(n))return "#c8b99f";if(/red|maroon/.test(n))return "#c91520";if(/blue/.test(n))return "#24558b";if(/black/.test(n))return "#202124";if(/green/.test(n))return "#3f7654";if(/orange/.test(n))return "#ed8127";if(/brown/.test(n))return "#795548";if(/yellow|gold/.test(n))return "#d6b64c";return "#d1d5db";};
 return <div><h2 className="text-2xl font-bold">{title}</h2><p className="mt-2 text-base text-slate-600">This variant is available in {colors.length} colour{colors.length===1?"":"s"}: {colors.map(x=>typeof x==="string"?x:x?.name).filter(Boolean).join(", ")}.</p><div className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"><div className="relative flex min-h-[280px] items-center justify-center bg-white p-5 sm:min-h-[390px] sm:p-8">{image?<img src={image} alt={title+" - "+activeName} className="max-h-[360px] w-full object-contain"/>:<p className="text-sm text-slate-500">Add a vehicle image in Admin Dashboard to preview colours.</p>}</div><div className="bg-slate-50 px-4 py-6 text-center sm:px-8"><div className="flex flex-wrap items-center justify-center gap-3">{colors.map((item,i)=>{const name=typeof item==="string"?item:item?.name||"Colour "+(i+1);return <button key={name+i} type="button" aria-label={name} title={name} onClick={()=>onSelect(i)} className={"flex h-11 w-11 items-center justify-center rounded-xl border bg-white shadow-sm "+(selected===i?"border-slate-500 ring-2 ring-slate-300":"border-slate-200")}><span className="grid h-8 w-8 place-items-center rounded-lg border border-black/10" style={{backgroundColor:hexFor(name)}}>{selected===i?<span className="text-slate-700">✓</span>:null}</span></button>})}</div><p className="mt-4 text-lg font-medium text-slate-800">{activeName}</p></div></div></div>;
}
