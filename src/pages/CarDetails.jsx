import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import CarPhoto from '@/components/CarPhoto';
import { Fuel, Gauge, Cog, Users, Zap, Shield, Ruler, Heart, Share2, Download, GitCompare, ChevronRight, Star, Check, MapPin } from 'lucide-react';
import CarCard from '@/components/CarCard';
import EMICalculator from '@/components/EMICalculator';

export default function CarDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [car,setCar]=useState(null),[similar,setSimilar]=useState([]),[reviews,setReviews]=useState([]),[loading,setLoading]=useState(true);
  const [activeImg,setActiveImg]=useState(0),[activeTab,setActiveTab]=useState('Overview'),[fuelFilter,setFuelFilter]=useState('All'),[transFilter,setTransFilter]=useState('All');
  const [selectedVariants,setSelectedVariants]=useState([]),[hideCommon,setHideCommon]=useState(false),[highlightDiff,setHighlightDiff]=useState(false),[selectedColor,setSelectedColor]=useState(null);
  useEffect(()=>{let live=true;setLoading(true);base44.entities.Car.get(id).then(c=>{if(!live)return;setCar(c);setActiveImg(0);setSelectedVariants([]);setSelectedColor(null);if(c?.brand)base44.entities.Car.filter({brand:c.brand},'-created_date',8).then(rows=>live&&setSimilar(rows.filter(x=>x.id!==c.id).slice(0,4))).catch(()=>{});base44.entities.Review.filter({car_name:c?.name},'-created_date',5).then(rows=>live&&setReviews(rows)).catch(()=>{});}).catch(()=>live&&setCar(null)).finally(()=>live&&setLoading(false));return()=>{live=false}},[id]);
  if(loading)return <div className="min-h-[60vh] grid place-items-center"><div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-red-600"/></div>;
  if(!car)return <div className="min-h-[60vh] grid place-items-center text-slate-600">Vehicle not found. <Link className="ml-2 text-red-600" to="/browse">Browse cars</Link></div>;
  const variants=Array.isArray(car.variants)?car.variants:[];
  const gallery=[...new Set([...(Array.isArray(car.gallery)?car.gallery:[]),car.image_url].filter(Boolean))];
  const brezzaColorDefaults=[
    {name:'Pearl Arctic White',hex:'#f5f5f2'},
    {name:'Splendid Silver',hex:'#bfc2c4'},
    {name:'Magma Grey',hex:'#77797b'},
    {name:'Bluish Black',hex:'#171b24'},
    {name:'Sizzling Red with Bluish Black Roof',hex:'#b51220'},
    {name:'Lustrous Beige',hex:'#b9a58a'},
    {name:'Vivacious Orange',hex:'#e66c19'},
    {name:'Pearl Arctic White with Bluish Black Roof',hex:'#f5f5f2'}
  ];
  const isBrezza=/brezza/i.test(car.name||'');
  const colors=Array.isArray(car.colors)&&car.colors.length?car.colors:(isBrezza?brezzaColorDefaults:[]);
  const brezzaColorImageDefaults={
    'Pearl Arctic White':'https://asset.autocarindia.com/static/image-galleries/images/20260725_080934_3ba2bbfc.jpg?fm=auto&q=75&w=728',
    'Splendid Silver':'https://asset.autocarindia.com/static/image-galleries/images/20260725_081000_d6770866.jpg?fm=auto&q=75&w=728',
    'Magma Grey':'https://asset.autocarindia.com/static/image-galleries/images/20260725_081005_31aeec63.jpg?fm=auto&q=75&w=728',
    'Bluish Black':'https://asset.autocarindia.com/static/image-galleries/images/20260725_080950_6aa2a43e.jpg?fm=auto&q=75&w=728',
    'Sizzling Red':'https://www.v3cars.com/media/model-imgs/007242Sizzling%20Red.webp',
    'Sizzling Red with Bluish Black Roof':'https://asset.autocarindia.com/static/image-galleries/images/20260725_080830_9a8e89b7.jpg?fm=auto&q=75&w=728',
    'Lustrous Beige':'https://asset.autocarindia.com/static/image-galleries/images/20260725_080928_f1c6a9f7.jpg?fm=auto&q=75&w=728',
    'Vivacious Orange':'https://asset.autocarindia.com/static/image-galleries/images/20260725_080942_03b77669.jpg?fm=auto&q=75&w=728',
    'Lustrous Beige with Bluish Black Roof':'https://asset.autocarindia.com/static/image-galleries/images/20260725_081024_3ce206da.jpg?fm=auto&q=75&w=728',
    'Pearl Arctic White with Bluish Black Roof':'https://asset.autocarindia.com/static/image-galleries/images/20260725_081029_36f0fcf1.jpg?fm=auto&q=75&w=728'
  };
  const initialColor=colors.length?(typeof colors[0]==='string'?colors[0]:colors[0]?.name):null;
  const currentColor=selectedColor||initialColor;
  const colorImages={...(isBrezza?brezzaColorImageDefaults:{}),...(car.color_images||car.colorImages||{})};
  const colorImage=currentColor&&(colorImages[currentColor]||colors.find(c=>typeof c==='object'&&c.name===currentColor)?.image_url);
  const activeGallery=colorImage?[colorImage,...gallery.filter(x=>x!==colorImage)]:gallery;
  const filteredVariants=variants.filter(v=>(fuelFilter==='All'||String(v.fuel_type||'').toLowerCase()===fuelFilter.toLowerCase())&&(transFilter==='All'||String(v.transmission||'').toLowerCase().includes(transFilter.toLowerCase())));
  const chosen=variants.filter((v,i)=>selectedVariants.includes(i));
  const specLabels=[...new Set(chosen.flatMap(v=>(v.specifications||[]).flatMap(s=>(s.items||[]).map(x=>x.label).filter(Boolean))))];
  const getSpec=(v,label)=>{const x=(v.specifications||[]).flatMap(s=>s.items||[]).find(x=>x.label===label);return x?.value||'—'};
  const different=label=>new Set(chosen.map(v=>getSpec(v,label))).size>1;
  const price=n=>Number(n)>0?'₹'+(Number(n)/100000).toFixed(2)+' Lakh':'Price on request';
  const nav=['Overview','360° View','Variants','Offers','Expert Opinion','Similar Cars','Colours','Brochure','Features','User Reviews'];
  const scrollTo=name=>{setActiveTab(name);const target=document.getElementById(name==='Overview'?'overview':name==='Colours'?'colours':name==='User Reviews'?'reviews':name.toLowerCase().replaceAll(' ','-'));target?.scrollIntoView({behavior:'smooth',block:'start'});};
  const toggleVariant=i=>setSelectedVariants(current=>current.includes(i)?current.filter(x=>x!==i):current.length<4?[...current,i]:current);
  return <main className="min-h-screen bg-[#f7f8fa] text-slate-900">
    <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6">
      <div className="mb-4 text-sm text-slate-500"><Link to="/">Home</Link> / <Link to={'/brand/'+(car.brand_slug||String(car.brand||'').toLowerCase().replace(/\\s+/g,'-'))}>{car.brand}</Link> / <span className="font-semibold text-slate-800">{car.name}</span></div>
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold sm:text-3xl">{car.brand} {car.name}</h1><p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">{car.description||car.overview||('Explore '+car.brand+' '+car.name+' price, variants, specifications, features, colours and reviews.')}</p></div><div className="rounded-lg bg-white px-4 py-2 text-sm shadow-sm"><span className="font-bold text-emerald-700">★ {car.user_rating||car.rating||'—'}</span> <span className="text-slate-500">User Rating</span></div></div>
      <nav className="sticky top-16 z-30 mt-5 flex gap-6 overflow-x-auto border-b border-slate-200 bg-white/95 px-2 shadow-sm backdrop-blur">{nav.map(n=><button key={n} onClick={()=>scrollTo(n)} className={'whitespace-nowrap border-b-2 px-1 py-4 text-sm '+(activeTab===n?'border-emerald-600 font-semibold text-emerald-700':'border-transparent text-slate-600 hover:text-slate-900')}>{n}</button>)}</nav>
      <section id="overview" className="mt-5 grid gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-[1.15fr_1fr]">
        <div><div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-xl bg-slate-50"><CarPhoto car={{...car,image_url:activeGallery[activeImg]||car.image_url}} alt={car.name} className="h-full w-full object-contain"/>{activeGallery.length>1&&<><button onClick={()=>setActiveImg((activeImg-1+activeGallery.length)%activeGallery.length)} className="absolute left-3 rounded-full bg-white p-3 shadow">‹</button><button onClick={()=>setActiveImg((activeImg+1)%activeGallery.length)} className="absolute right-3 rounded-full bg-white p-3 shadow">›</button></>}</div><div className="mt-3 flex gap-2 overflow-x-auto">{activeGallery.map((src,i)=><button key={src+i} onClick={()=>setActiveImg(i)} className={'h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 '+(i===activeImg?'border-emerald-600':'border-slate-200')}><img src={src} alt="" className="h-full w-full object-contain"/></button>)}</div></div>
        <div className="flex flex-col justify-center p-2 sm:p-5"><p className="text-sm font-semibold text-slate-500">{car.brand} {car.name} Price</p><h2 className="mt-2 text-3xl font-extrabold">{price(car.price)}</h2><p className="mt-1 text-sm text-slate-500">Ex-showroom price · On-road price may vary by city</p><div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">{[[ 'Fuel',car.fuel_type],['Mileage',car.mileage],['Transmission',car.transmission],['Engine',car.engine]].map(([k,v])=><div key={k} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{k}</p><p className="mt-1 text-sm font-semibold">{v||'—'}</p></div>)}</div><div className="mt-5 rounded-xl bg-slate-50 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-bold">EMI Calculator</p><p className="mt-1 text-sm text-slate-600">Estimate monthly payments for your selected car</p></div><Link to="/emi" className="rounded-lg border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-700">Calculate EMI</Link></div></div><a href="#dealer-inquiry" className="mt-5 rounded-lg bg-orange-600 px-5 py-3 text-center font-bold text-white hover:bg-orange-700">Get Best Offers</a><div className="mt-3 flex flex-wrap gap-3 text-sm"><Link to="/compare" className="font-semibold text-sky-700">Compare Cars</Link><button onClick={()=>navigator.clipboard?.writeText(window.location.href)} className="text-slate-600">Share</button></div></div>
      </section>
      <section id="variants" className="scroll-mt-36 py-10"><div className="mb-4"><h2 className="text-2xl font-bold">{car.brand} {car.name} Variants</h2><p className="mt-1 text-sm text-slate-600">{variants.length} variants available. Select variants to compare their prices and specifications.</p></div>
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm"><div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 p-4"><span className="mr-2 text-sm font-semibold">Filter by:</span>{['All',...new Set(variants.map(v=>v.fuel_type).filter(Boolean))].map(f=><button key={f} onClick={()=>setFuelFilter(f)} className={'rounded-full border px-4 py-2 text-sm '+(fuelFilter===f?'border-emerald-700 bg-emerald-50 text-emerald-800':'border-slate-300 bg-white')}>{f}</button>)}<span className="ml-2 text-sm font-semibold">Transmission:</span>{['All','Manual','Automatic'].map(t=><button key={t} onClick={()=>setTransFilter(t)} className={'rounded-full border px-3 py-2 text-sm '+(transFilter===t?'border-emerald-700 bg-emerald-50 text-emerald-800':'border-slate-300 bg-white')}>{t}</button>)}</div>
        {filteredVariants.length?filteredVariants.map(v=>{const index=variants.indexOf(v);return <div key={index} className="border-b border-slate-100 p-4 last:border-0"><div className="flex flex-wrap items-center justify-between gap-3"><div><Link to={'/car/'+id+'/variant/'+index} className="text-lg font-bold text-sky-700 hover:underline">{v.name} →</Link><p className="mt-1 text-sm text-slate-500">{[v.fuel_type,v.transmission,v.mileage,v.engine].filter(Boolean).join(' · ')}</p></div><div className="text-right"><p className="font-bold">{price(v.price)}</p><p className="text-xs text-slate-500">Ex-showroom</p></div></div><div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">{(v.specifications||[]).flatMap(s=>s.items||[]).slice(0,5).map(x=>x.label+': '+x.value).join(' · ')}</p><label className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={selectedVariants.includes(index)} onChange={()=>toggleVariant(index)} className="h-4 w-4 accent-emerald-700"/> Add to Compare</label></div></div>}) : <p className="p-8 text-center text-sm text-slate-500">No variants match these filters.</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50 p-4"><p className="text-sm font-semibold text-emerald-900">{selectedVariants.length} of 4 variants selected</p><button disabled={selectedVariants.length<2} onClick={()=>navigate('/car/'+id+'/compare?variants='+selectedVariants.join(','))} className="rounded-lg bg-orange-600 px-6 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">Compare Selected Variants</button></div></div>
      </section>
      <section id="colours" className="scroll-mt-36 border-t border-slate-200 py-10">
        <h2 className="text-2xl font-bold">{selectedColor||'Car'} Colours</h2>
        <p className="mt-1 text-sm text-slate-600">{car.name} is offered in {colors.length||0} colours{colors.length?' — choose a colour to see the matching car image.':'. Colour options will appear after they are added in Admin Dashboard.'}</p>
        {colors.length>0&&<div className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="relative flex min-h-[260px] items-center justify-center bg-white p-4 sm:min-h-[430px] sm:p-8">
            <CarPhoto car={{...car,image_url:colorImage||car.image_url}} alt={car.name+' '+(selectedColor||'')} className="h-full max-h-[420px] w-full object-contain"/>
            {colorImage&&<span className="absolute bottom-3 left-3 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"> {selectedColor} image</span>}
            {!colorImage&&<span className="absolute bottom-3 left-3 rounded-md bg-slate-600/80 px-3 py-1.5 text-xs font-semibold text-white">Image for another variant</span>}
          </div>
          <div className="bg-slate-50 px-4 py-6 text-center sm:px-8">
            <div className="flex flex-wrap justify-center gap-4">{colors.map((c,i)=>{const name=typeof c==='string'?c:c.name||'Colour '+(i+1);const fallback=({white:'#f8fafc',silver:'#cbd5e1',grey:'#858585',gray:'#858585',red:'#c41220',blue:'#2563eb',black:'#171717',brown:'#795548',orange:'#ea580c',green:'#15803d',yellow:'#eab308'});const hex=(typeof c==='object'&&(c.hex||c.color))||Object.entries(fallback).find(([k])=>name.toLowerCase().includes(k))?.[1]||'#9ca3af';const active=(selectedColor|| (typeof colors[0]==='string'?colors[0]:colors[0]?.name))===name;return <button key={name+i} type="button" title={name} aria-label={'Show '+name+' car image'} onClick={()=>{setSelectedColor(name);setActiveImg(0)}} className={'flex h-11 w-11 items-center justify-center rounded-xl border shadow-sm transition '+(active?'border-slate-700 bg-white ring-2 ring-slate-300':'border-slate-300 bg-white hover:scale-105')}><span className="h-8 w-8 rounded-lg border border-black/10" style={{backgroundColor:hex}}>{active&&<span className="grid h-full place-items-center text-lg text-slate-700">✓</span>}</span></button>})}</div>
            <p className="mt-5 text-xl font-semibold text-slate-800">{selectedColor|| (typeof colors[0]==='string'?colors[0]:colors[0]?.name)}</p>
          </div>
        </div>}
      </section>
      <section id="offers" className="scroll-mt-36 border-t border-slate-200 py-10"><h2 className="text-2xl font-bold">Offers</h2><div className="mt-4 rounded-xl border border-slate-200 bg-white p-5"><p className="font-semibold">Get the latest {car.name} offers</p><p className="mt-1 text-sm text-slate-500">Contact us to request current dealer offers and availability.</p><a href="#dealer-inquiry" className="mt-4 inline-block rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-bold text-white">Get Offers</a></div></section>
      <section id="expert-opinion" className="scroll-mt-36 border-t border-slate-200 py-10"><h2 className="text-2xl font-bold">Expert Opinion</h2><p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600">{car.expert_opinion||car.description||'Expert review will be updated soon.'}</p></section>
      <section id="features" className="scroll-mt-36 border-t border-slate-200 py-10"><h2 className="text-2xl font-bold">Features</h2><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{(car.features||[]).map((f,i)=><div key={i} className="rounded-lg border border-slate-200 bg-white p-4 text-sm">✓ {f}</div>)}</div></section>
      <section id="brochure" className="scroll-mt-36 border-t border-slate-200 py-10"><h2 className="text-2xl font-bold">Brochure</h2>{car.brochure_url?<a href={car.brochure_url} target="_blank" rel="noreferrer" className="mt-3 inline-block rounded-lg border border-emerald-700 px-5 py-3 font-semibold text-emerald-700">Download Brochure</a>:<p className="mt-2 text-sm text-slate-500">Brochure will appear here after upload from Admin Dashboard.</p>}</section>
      <section id="reviews" className="scroll-mt-36 border-t border-slate-200 py-10"><h2 className="text-2xl font-bold">User Reviews</h2>{reviews.length?<div className="mt-4 grid gap-4 md:grid-cols-2">{reviews.map(r=><div key={r.id} className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex justify-between"><b>{r.author||'User'}</b><span className="text-amber-500">★ {r.rating||'—'}/5</span></div><p className="mt-3 text-sm text-slate-600">{r.comment||r.review||''}</p></div>)}</div>:<p className="mt-2 text-sm text-slate-500">No reviews yet. Be the first to share your experience.</p>}</section>
      <section id="similar-cars" className="scroll-mt-36 border-t border-slate-200 py-10"><h2 className="text-2xl font-bold">Similar Cars</h2><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{similar.map(c=><CarCard key={c.id} car={c}/>)}</div></section>
      <section id="dealer-inquiry" className="scroll-mt-36 border-t border-slate-200 py-10"><h2 className="text-2xl font-bold">Request a Test Drive / Best Offer</h2><p className="mt-2 text-sm text-slate-500">Connect with us for {car.name} offers and availability in your city.</p><DealerForm carName={car.name} carId={car.id} city={car.city}/></section>
    </div>
  </main>;
}

function MiniSpec({ icon: Icon, label }) {
  return (
    <div className="flex flex-col items-center gap-1 py-3 border border-hairline">
      <Icon className="w-4 h-4 text-primary" />
      <span className="text-[10px] font-mono-data text-muted-foreground">{label}</span>
    </div>
  );
}

function SpecBlock({ icon: Icon, label, value }) {
  return (
    <div className="bg-card p-5">
      <Icon className="w-5 h-5 text-primary mb-3" />
      <p className="text-xs font-mono-data uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="font-mono-data text-lg font-semibold mt-1">{value || '—'}</p>
    </div>
  );
}

function ReviewCard({ r }) {
  return (
    <div className="bg-card border border-hairline p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="font-semibold text-sm">{r.author}</p>
          <span className="chip mt-1">{r.type}</span>
        </div>
        <div className="flex">{Array.from({ length: 5 }).map((_,i) => <Star key={i} className={`w-3.5 h-3.5 ${i < r.rating ? 'text-primary fill-primary' : 'text-muted-foreground/30'}`} />)}</div>
      </div>
      <p className="font-medium text-sm mb-2">{r.title}</p>
      <p className="text-sm text-muted-foreground leading-relaxed mb-3">{r.body}</p>
      {r.pros?.length > 0 && <div className="text-xs"><span className="text-primary">Pros: </span>{r.pros.join(', ')}</div>}
      {r.cons?.length > 0 && <div className="text-xs mt-1"><span className="text-destructive">Cons: </span>{r.cons.join(', ')}</div>}
    </div>
  );
}

function DealerForm({ carName, carId, city }) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", email: "", city: city || "" });
  const update = (e) => setForm(current => ({ ...current, [e.target.name]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      await base44.entities.Contact.create({ name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim(), city: form.city.trim(), car_name: carName, car_id: carId, message: "Request a test drive / best offer", status: "New" });
      setSent(true);
    } catch (err) { setError(err.message || "Unable to submit inquiry. Please try again."); }
    finally { setBusy(false); }
  };
  return sent ? (
    <div className="bg-card border border-primary/40 p-8 flex flex-col items-center justify-center text-center">
      <Check className="w-10 h-10 text-primary mb-3" />
      <p className="font-heading text-lg font-bold">Inquiry submitted.</p>
      <p className="text-sm text-muted-foreground mt-1">A dealer will contact you shortly regarding the {carName}.</p>
    </div>
  ) : (
    <form onSubmit={submit} className="bg-card border border-hairline p-6 space-y-3">
      <input required name="name" value={form.name} onChange={update} placeholder="Full name" autoComplete="name" className="w-full bg-secondary border border-hairline px-4 py-3 text-sm outline-none focus:border-primary/50" />
      <input required name="phone" value={form.phone} onChange={update} type="tel" pattern="[0-9+() -]{8,18}" placeholder="Phone number" autoComplete="tel" className="w-full bg-secondary border border-hairline px-4 py-3 text-sm outline-none focus:border-primary/50" />
      <input required name="email" value={form.email} onChange={update} type="email" placeholder="Email" autoComplete="email" className="w-full bg-secondary border border-hairline px-4 py-3 text-sm outline-none focus:border-primary/50" />
      <input required name="city" value={form.city} onChange={update} placeholder="Your city" className="w-full bg-secondary border border-hairline px-4 py-3 text-sm outline-none focus:border-primary/50" />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <button type="submit" disabled={busy} className="btn-showcardetail w-full">{busy ? "Submitting…" : "Submit Inquiry"}</button>
    </form>
  );
}