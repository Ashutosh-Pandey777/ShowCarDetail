import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import CarPhoto from '@/components/CarPhoto';
import { Fuel, Gauge, Cog, Users, Zap, Shield, Ruler, Heart, Share2, Download, GitCompare, ChevronRight, ChevronUp, ChevronDown, Star, Check, MapPin } from 'lucide-react';
import CarCard from '@/components/CarCard';
import EMICalculator from '@/components/EMICalculator';
import RateReviewFlow from '@/components/RateReviewFlow';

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
const FRONX_COLOUR_IMAGES = {
  "Nexa Blue (Celestial)": "https://stimg.cardekho.com/images/car-images/930x620/Maruti/FRONX/11733/Maruti-FRONX-Delta-Plus-Opt/1721224574371/221_nexa-blue_1a4488.jpg?tr=w-898",
  "Arctic White": "https://cdn.cars24.com/prod/new-car-cms/Maruti-Suzuki/fronx/2024/04/01/67a6c862-86fa-4c0e-ba75-90ce4536fbdf-Maruti-Suzuki_fronx_Arctic-White_1_.png",
  "Splendid Silver": "https://www.v3cars.com/media/model-imgs/801496Splendid%20Silver.webp",
  "Grandeur Grey": "https://cdn.cars24.com/prod/new-car-cms/Maruti-Suzuki/fronx/2024/04/01/dc868cc0-497f-4fae-83c6-6db065bd37a1-Maruti-Suzuki_fronx_Grandeur-Grey_1_.png",
  "Earthen Brown": "https://ackodrive-prod.ackoassets.com/image/maruti-suzuki/fronx/earthen-brown/images_cdn/large/Transparent.webp",
  "Opulent Red": "https://img.gaadicdn.com/images/car-images/930x620/Maruti/FRONX/9243/1674108445763/226_opulent-red_ee4641.jpg",
  "Bluish Black": "https://www.carandbike.com/_next/image?q=75&url=https%3A%2F%2Fimages.carandbike.com%2Fcar-images%2Fcolors%2Fmaruti-suzuki%2Ffronx%2Fmaruti-suzuki-fronx-bluish-black.png%3Fv%3D1682397986&w=750"
};
const DZIRE_COLOUR_IMAGES = {
  "Arctic White": "https://cdn-s3.autocarindia.com/legacy/cdni/mmv_images/colors/20250610052903_Maruti_Suzuki_Dzire_Pearl_Arctic_White%5B1%5D.jpg?fm=auto&q=75&w=728",
  "Pearl Arctic White": "https://cdn-s3.autocarindia.com/legacy/cdni/mmv_images/colors/20250610052903_Maruti_Suzuki_Dzire_Pearl_Arctic_White%5B1%5D.jpg?fm=auto&q=75&w=728",
  "Gallant Red": "https://cdn-s3.autocarindia.com/legacy/cdni/mmv_images/colors/20250610052916_Maruti_Suzuki_Dzire_Gallant_Red%5B1%5D.jpg?fm=auto&q=75&w=728",
  "Alluring Blue": "https://cdn-s3.autocarindia.com/legacy/cdni/mmv_images/colors/20250610052749_Maruti_Suzuki_Dzire_Alluring_Blue%5B1%5D.jpg?fm=auto&q=75&w=728"
};
const colourImageFor = (name) => BREZZA_COLOUR_IMAGES[name] || BREZZA_COLOUR_IMAGES[String(name || "").trim()] || "";

export default function CarDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [car,setCar]=useState(null),[similar,setSimilar]=useState([]),[reviews,setReviews]=useState([]),[loading,setLoading]=useState(true);
  const [activeImg,setActiveImg]=useState(0),[activeTab,setActiveTab]=useState('Overview'),[fuelFilter,setFuelFilter]=useState('All'),[transFilter,setTransFilter]=useState('All');
  const [selectedVariants,setSelectedVariants]=useState([]),[hideCommon,setHideCommon]=useState(false),[highlightDiff,setHighlightDiff]=useState(false),[selectedColor,setSelectedColor]=useState(null),[rateReviewOpen,setRateReviewOpen]=useState(false),[expandedTrimGroups,setExpandedTrimGroups]=useState({});
  useEffect(()=>{let live=true;setLoading(true);base44.entities.Car.get(id).then(c=>{if(!live)return;setCar(c);setActiveImg(0);setSelectedVariants([]);setSelectedColor(null);if(c?.brand)base44.entities.Car.filter({brand:c.brand},'-created_date',30).then(rows=>live&&setSimilar(rows.filter(x=>x.id!==c.id&&String(x.condition||x.listing_type||'').trim().toLowerCase()===String(c.condition||c.listing_type||'').trim().toLowerCase()).slice(0,4))).catch(()=>{});base44.entities.Review.filter({car_name:c?.name},'-created_date',100).then(rows=>live&&setReviews(rows)).catch(()=>{});}).catch(()=>live&&setCar(null)).finally(()=>live&&setLoading(false));return()=>{live=false}},[id]);
  if(loading)return <div className="min-h-[60vh] grid place-items-center"><div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-red-600"/></div>;
  if(!car)return <div className="min-h-[60vh] grid place-items-center text-slate-600">Vehicle not found. <Link className="ml-2 text-red-600" to="/browse">Browse cars</Link></div>;
  const variants=Array.isArray(car.variants)?car.variants:[];
  const visibleVariants=variants.filter(v=>v.is_visible!==false);
  const gallery=[...new Set([...(Array.isArray(car.gallery)?car.gallery:[]),car.image_url].filter(Boolean))];
  // Prefer model-level colours; if none are configured, collect unique colours
  // from its variants so the model Colours section is not left empty.
  const variantColors=variants.flatMap(v=>Array.isArray(v.colors)?v.colors:[]);
  const colourLabel=item=>typeof item==="string"?item.trim():String(item?.name||"").trim();
  const modelColors=Array.isArray(car.colors)?car.colors:[];
  const colors=modelColors.length?modelColors:variantColors.filter((item,index,list)=>colourLabel(item)&&list.findIndex(x=>colourLabel(x).toLowerCase()===colourLabel(item).toLowerCase())===index);
  const isBrezza=/brezza/i.test(car.name||"");
  const isFronx=/fronx/i.test(car.name||"");
  const isDzire=/dzire/i.test(car.name||"");
  const colorImages={...(isBrezza?BREZZA_COLOUR_IMAGES:{}),...(isFronx?FRONX_COLOUR_IMAGES:{}),...(isDzire?DZIRE_COLOUR_IMAGES:{}),...(car.color_images||car.colorImages||{}),...Object.assign({},...variants.map(v=>v.color_images||v.colorImages||{}))};
  const activeGallery=gallery;
  const trimOrder=['Sigma','Delta','Delta Plus','Zeta','Zeta Plus','Alpha','Alpha (O)'];
  const trimName=v=>{
    const explicit=v.trim_name||v.trim||v.variant_group;
    if(explicit)return String(explicit).trim();
    let raw=String(v.name||'Variant');
    [car.brand,car.name].filter(Boolean).sort((a,b)=>String(b).length-String(a).length).forEach(prefix=>{raw=raw.replace(new RegExp('^'+String(prefix).replace(/[.*+?^${}()|[\\]\\\\]/g,'\\\\  const filteredVariants=visibleVariants.filter(v=>(fuelFilter==='All'||String(v.fuel_type||'').toLowerCase()===fuelFilter.toLowerCase())&&(transFilter==='All'||String(v.transmission||'').toLowerCase().includes(transFilter.toLowerCase())));
  const trimName=v=>String(v.name||'Variant').replace(/\\s*[-|/]?\\s*(petrol|diesel|cng|electric|hybrid)\\s*$/i,'').replace(/\\s*[-|/]?\\s*(manual|automatic|amt|cvt|dct|at|mt)\\s*$/i,'').trim()||String(v.name||'Variant');
  const variantGroups=filteredVariants.reduce((groups,v)=>{const name=trimName(v);if(!groups[name])groups[name]=[];groups[name].push(v);return groups;},{});')+'\\\\s*','i'),'');});
    const match=raw.match(/\\b(Alpha\\s*\\(O\\)|Alpha\\s+O|Delta\\s+Plus|Zeta\\s+Plus|Sigma|Delta|Zeta|Alpha)\\b/i);
    if(match)return match[1].replace(/\\s+/g,' ').replace(/^alpha\\s+o$/i,'Alpha (O)').replace(/\\b\\w/g,x=>x.toUpperCase());
    return raw.replace(/\\b(petrol|diesel|cng|electric|hybrid|manual|automatic|amt|cvt|dct|at|mt)\\b/ig,'').replace(/\\b\\d+(?:\\.\\d+)?\\s*(?:cc|l|litre|liter)\\b/ig,'').replace(/[|,/-]+/g,' ').replace(/\\s+/g,' ').trim()||String(v.name||'Variant');
  };
  const variantGroups=visibleVariants.reduce((groups,v)=>{const name=trimName(v);if(!groups[name])groups[name]=[];groups[name].push(v);return groups;},{});
  const orderedTrimGroups=Object.entries(variantGroups).sort((a,b)=>{
    const ai=trimOrder.findIndex(x=>x.toLowerCase()===a[0].toLowerCase()),bi=trimOrder.findIndex(x=>x.toLowerCase()===b[0].toLowerCase());
    return (ai<0?999:ai)-(bi<0?999:bi)||a[0].localeCompare(b[0]);
  });
  const specItemsFor=items=>items.flatMap(x=>(x.specifications||[]).flatMap(s=>s.items||[])).filter(x=>x.label);
  const hasFeature=x=>{const value=String(x.value??'').trim().toLowerCase();return value!==''&&!['no','false','not available','n/a','na','-','—'].includes(value);};
  const trimFeatures=items=>{const map=new Map();specItemsFor(items).filter(hasFeature).forEach(x=>map.set(String(x.label).trim().toLowerCase(),String(x.label).trim()));return map;};
  const priceValue=n=>Number(n)>0?'₹'+(Number(n)/100000).toFixed(2)+' Lakh':'Price on request';
  const metric=(item,keys)=>{const direct=keys.map(k=>item?.[k]).find(x=>x!==undefined&&x!==null&&String(x).trim()!=='');if(direct)return String(direct);const found=specItemsFor([item]).find(x=>keys.some(k=>new RegExp(k.replace(/_/g,'[ _]'),'i').test(String(x.label||''))));return found?.value||'';};
  const getTrimFeaturesOver=(groupIndex)=>{
    if(groupIndex<=0)return [];
    const current=trimFeatures(orderedTrimGroups[groupIndex][1]),previous=trimFeatures(orderedTrimGroups[groupIndex-1][1]);
    return [...current.entries()].filter(([key])=>!previous.has(key)).map(([,label])=>label).slice(0,16);
  };
  const chosen=variants.filter((v,i)=>v.is_visible!==false&&selectedVariants.includes(i));
  const specLabels=[...new Set(chosen.flatMap(v=>(v.specifications||[]).flatMap(s=>(s.items||[]).map(x=>x.label).filter(Boolean))))];
  const getSpec=(v,label)=>{const x=(v.specifications||[]).flatMap(s=>s.items||[]).find(x=>x.label===label);return x?.value||'—'};
  const different=label=>new Set(chosen.map(v=>getSpec(v,label))).size>1;
  const price=(minimum,maximum=minimum)=>{const min=Number(minimum)||0;const max=Number(maximum)||min;const format=value=>'₹'+(value/100000).toFixed(2)+' Lakh';return min>0?(max>min?format(min)+' - '+format(max):format(min)):'Price on request'};
  const nav=['Overview','360° View','Variants','Similar Cars','Colours','User Reviews'];
  const scrollTo=name=>{setActiveTab(name);const target=document.getElementById(name==='Overview'?'overview':name==='Colours'?'colours':name==='User Reviews'?'reviews':name.toLowerCase().replaceAll(' ','-'));target?.scrollIntoView({behavior:'smooth',block:'start'});};
  const toggleVariant=i=>setSelectedVariants(current=>current.includes(i)?current.filter(x=>x!==i):current.length<4?[...current,i]:current);
  return <main className="min-h-screen bg-[#f7f8fa] text-slate-900">
    <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6">
      <div className="mb-4 text-sm text-slate-500"><Link to="/">Home</Link> / <Link to={'/brand/'+(car.brand_slug||String(car.brand||'').toLowerCase().replace(/\\s+/g,'-'))}>{car.brand}</Link> / <span className="font-semibold text-slate-800">{car.name}</span></div>
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold sm:text-3xl">{car.brand} {car.name}</h1><p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">{car.description||car.overview||('Explore '+car.brand+' '+car.name+' price, variants, specifications, features, colours and reviews.')}</p></div><button onClick={()=>setRateReviewOpen(true)} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm hover:border-emerald-600"><span className="rounded-md bg-emerald-700 px-2 py-1 font-bold text-white">★</span><span className="font-semibold text-emerald-800">{reviews.length?(reviews.reduce((sum,r)=>sum+(Number(r.rating)||0),0)/reviews.length).toFixed(1):car.user_rating||car.rating||"—"}</span><span className="text-slate-500">User Rating ({reviews.length})</span><span className="font-semibold text-sky-700">Rate & Review</span></button></div>
      <nav className="sticky top-16 z-30 mt-5 flex gap-6 overflow-x-auto border-b border-slate-200 bg-white/95 px-2 shadow-sm backdrop-blur">{nav.map(n=><button key={n} onClick={()=>scrollTo(n)} className={'whitespace-nowrap border-b-2 px-1 py-4 text-sm '+(activeTab===n?'border-emerald-600 font-semibold text-emerald-700':'border-transparent text-slate-600 hover:text-slate-900')}>{n}</button>)}</nav>
      <section id="overview" className="mt-5 grid gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-[1.15fr_1fr]">
        <div><div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-xl bg-slate-50"><CarPhoto car={{...car,image_url:activeGallery[activeImg]||car.image_url}} alt={car.name} className="h-full w-full object-contain"/>{activeGallery.length>1&&<><button onClick={()=>setActiveImg((activeImg-1+activeGallery.length)%activeGallery.length)} className="absolute left-3 rounded-full bg-white p-3 shadow">‹</button><button onClick={()=>setActiveImg((activeImg+1)%activeGallery.length)} className="absolute right-3 rounded-full bg-white p-3 shadow">›</button></>}</div><div className="mt-3 flex gap-2 overflow-x-auto">{activeGallery.map((src,i)=><button key={src+i} onClick={()=>setActiveImg(i)} className={'h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 '+(i===activeImg?'border-emerald-600':'border-slate-200')}><img src={src} alt="" className="h-full w-full object-contain"/></button>)}</div></div>
        <div className="flex flex-col justify-center p-2 sm:p-5"><p className="text-sm font-semibold text-slate-500">{car.brand} {car.name} Price</p><h2 className="mt-2 text-3xl font-extrabold">{price(car.price,car.max_price)}</h2><p className="mt-1 text-sm text-slate-500">Ex-showroom price · On-road price may vary by city</p><div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">{[[ 'Fuel',car.fuel_type],['Mileage',car.mileage],['Transmission',car.transmission],['Engine',car.engine]].map(([k,v])=><div key={k} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{k}</p><p className="mt-1 text-sm font-semibold">{v||'—'}</p></div>)}</div><div className="mt-5 rounded-xl bg-slate-50 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-bold">EMI Calculator</p><p className="mt-1 text-sm text-slate-600">Estimate monthly payments for your selected car</p></div><Link to="/emi" className="rounded-lg border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-700">Calculate EMI</Link></div></div><a href="#dealer-inquiry" className="mt-5 rounded-lg bg-orange-600 px-5 py-3 text-center font-bold text-white hover:bg-orange-700">Get Best Offers</a><div className="mt-3 flex flex-wrap gap-3 text-sm"><Link to="/compare" className="font-semibold text-sky-700">Compare Cars</Link><button onClick={()=>navigator.clipboard?.writeText(window.location.href)} className="text-slate-600">Share</button></div></div>
      </section>
      <section id="variants" className="scroll-mt-36 py-10">
        <div className="mb-4">
          <h2 className="text-2xl font-bold">{car.brand} {car.name} Variants</h2>
          <p className="mt-1 text-sm text-slate-600">{visibleVariants.length} variants available. Choose a trim and compare individual fuel / transmission options.</p>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {orderedTrimGroups.length?orderedTrimGroups.map(([trim,items],groupIndex)=>{
            const indexes=items.map(item=>variants.indexOf(item)).filter(i=>i>=0);
            const prices=items.map(x=>Number(x.price)||0).filter(x=>x>0);
            const min=prices.length?Math.min(...prices):0,max=prices.length?Math.max(...prices):0;
            const isExpanded=expandedTrimGroups[trim]??(items.length<=3);
            const shownItems=isExpanded?items:items.slice(0,3);
            const previousTrim=groupIndex>0?orderedTrimGroups[groupIndex-1][0]:'';
            const addedFeatures=getTrimFeaturesOver(groupIndex);
            return <article key={trim} className="border-b border-slate-200 p-4 last:border-b-0 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link to={'/car/'+id+'/variant/'+indexes[0]} className="text-xl font-semibold text-sky-700 hover:underline">{car.name} {trim}</Link>
                  <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={indexes.some(i=>selectedVariants.includes(i))} onChange={()=>toggleVariant(indexes[0])} className="h-5 w-5 rounded border-slate-400 accent-sky-700"/>
                    Compare
                  </label>
                </div>
                <p className="whitespace-nowrap text-lg font-semibold">{prices.length?priceValue(min)+(max>min?' - '+priceValue(max).replace('₹','Rs. '):''):'Price on request'}</p>
              </div>
              {addedFeatures.length>0&&previousTrim&&<div className="mt-3 text-[15px] leading-6 text-slate-700">
                <b>Features over {previousTrim}:</b> {addedFeatures.join('  |  ')}
              </div>}
              <div className="mt-3 overflow-hidden rounded-2xl border border-slate-300 bg-[#f7f7f7]">
                {shownItems.map((item,itemIndex)=>{
                  const index=variants.indexOf(item);
                  const fuel=item.fuel_type||(/\\b(cng|petrol|diesel|electric|hybrid)\\b/i.exec(item.name||'')?.[1]||'Fuel');
                  const transmission=item.transmission||(/\\b(automatic|manual|amt|cvt|dct|at|mt)\\b/i.exec(item.name||'')?.[1]||'Transmission');
                  const power=metric(item,['power','bhp']);
                  const torque=metric(item,['torque']);
                  const mileage=metric(item,['mileage']);
                  return <div key={index} className={'px-3 py-3 sm:px-4 '+(itemIndex?'border-t border-slate-300':'')}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[17px]">
                      <Link to={'/car/'+id+'/variant/'+index} className="font-medium text-slate-900 hover:text-sky-700">{fuel} | {transmission}</Link>
                      <span className="font-medium">{priceValue(item.price)}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-slate-600">
                        {[power,torque,mileage].filter(Boolean).map((value,i)=><span key={i} className="before:mr-1.5 before:inline-block before:h-1.5 before:w-1.5 before:rounded-full before:bg-slate-400">{value}</span>)}
                      </div>
                      <a href="#dealer-inquiry" className="font-semibold text-sky-700 hover:underline">Get Offers</a>
                    </div>
                  </div>;
                })}
              </div>
              {items.length>2&&<div className="mt-3 flex justify-center">
                <button type="button" onClick={()=>setExpandedTrimGroups(prev=>({...prev,[trim]:!isExpanded}))} className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
                  {isExpanded?'Collapse':'View More'} {isExpanded?<ChevronUp size={17}/>:<ChevronDown size={17}/>}
                </button>
              </div>}
            </article>;
          }):<p className="p-8 text-center text-sm text-slate-500">No variants available.</p>}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-semibold text-slate-700">{selectedVariants.length} of 4 variants selected</p>
            <button disabled={selectedVariants.length<2} onClick={()=>navigate('/car/'+id+'/compare?variants='+selectedVariants.join(','))} className="rounded-lg bg-orange-600 px-6 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">Compare Selected Variants</button>
          </div>
        </div>
      </section>
      <section id="colours" className="scroll-mt-36 border-t border-slate-200 py-10"><ColourGallery title={car.brand+" "+car.name+" Colours"} colors={colors} images={colorImages} fallbackImage={car.image_url || gallery[0]} /></section>
      <section id="reviews" className="scroll-mt-36 border-t border-slate-200 py-10"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold">User Reviews</h2></div>{reviews.length?<div className="mt-4 grid gap-4 md:grid-cols-2">{reviews.map(r=><div key={r.id} className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex justify-between gap-3"><b>{r.author||'User'}</b><span className="shrink-0 text-amber-500">★ {r.rating||'—'}/5</span></div>{r.title&&<h3 className="mt-3 font-semibold">{r.title}</h3>}<p className="mt-2 text-sm text-slate-600">{r.body||r.comment||r.review||''}</p><p className="mt-3 text-xs text-slate-500">{[r.generation,r.engine,r.transmission,r.variant_name].filter(Boolean).join(' · ')}</p></div>)}</div>:<p className="mt-2 text-sm text-slate-500">No reviews yet. Be the first to share your experience.</p>}</section>
      <section id="similar-cars" className="scroll-mt-36 border-t border-slate-200 py-10"><h2 className="text-2xl font-bold">Similar Cars</h2><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{similar.map(c=><CarCard key={c.id} car={c}/>)}</div></section>
      <section id="dealer-inquiry" className="scroll-mt-36 border-t border-slate-200 py-10"><h2 className="text-2xl font-bold">Request a Test Drive / Best Offer</h2><p className="mt-2 text-sm text-slate-500">Connect with us for {car.name} offers and availability in your city.</p><DealerForm carName={car.name} carId={car.id} city={car.city}/></section>
    </div>
    {rateReviewOpen&&<RateReviewFlow car={car} onClose={()=>setRateReviewOpen(false)} onSaved={()=>base44.entities.Review.filter({car_name:car.name},'-created_date',100).then(setReviews).catch(()=>{})}/>}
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

function ColourGallery({ title, colors = [], images = {}, fallbackImage }) {
  const entries = colors.map((item, index) => {
    const name = typeof item === "string" ? item.trim() : String(item?.name || "").trim();
    if (!name) return null;
    const normalizedName = name.toLowerCase().replace(/\\s+/g, " ");
    const mappedImage = Object.entries(images || {}).find(([key]) =>
      String(key).trim().toLowerCase().replace(/\\s+/g, " ") === normalizedName
    )?.[1];
    const image = (typeof item === "object" && (item?.image_url || item?.image || item?.url)) || mappedImage || "";
    const hex = (typeof item === "object" && (item.hex || item.color)) || colourHex(name);
    const parts = name.split(/\s+with\s+/i).map(part=>part.replace(/\s+roof$/i,"").trim()).filter(Boolean).slice(0,2);
    return { name, image, hex, parts, index };
  }).filter(Boolean);
  const [selected, setSelected] = React.useState(0);
  useEffect(() => setSelected(0), [title, colors.length]);
  const active = entries[selected];
  return <div>
    <h2 className="text-2xl font-bold">{title}</h2>
    {entries.length ? <>
      <div className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="relative flex min-h-[280px] items-center justify-center bg-white p-5 sm:min-h-[390px] sm:p-8">
          {active?.image ? <img key={active.image + selected} src={active.image} alt={title} className="max-h-[360px] w-full object-contain" onError={(e) => { if (fallbackImage && e.currentTarget.src !== fallbackImage) e.currentTarget.src = fallbackImage; else e.currentTarget.style.visibility = "hidden"; }} /> : <p className="max-w-md text-center text-sm text-slate-500">Is colour ki car image Admin Dashboard mein upload nahi hai. Har colour ke liye alag matching image upload karein.</p>}
        </div>
        <div className="bg-slate-50 px-4 py-6 sm:px-8">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {entries.map((entry, i)=><button key={entry.name+i} type="button" aria-label={entry.name} title={entry.name} onClick={()=>setSelected(i)} className={"flex h-11 w-11 items-center justify-center rounded-xl border bg-white shadow-sm "+(selected===i?"border-slate-500 ring-2 ring-slate-300":"border-slate-200")}>
              <span className="relative h-8 w-8 overflow-hidden rounded-lg border border-black/10" style={{background:entry.parts.length>1?'linear-gradient(90deg, '+colourHex(entry.parts[0])+' 0 50%, '+colourHex(entry.parts[1])+' 50% 100%)':entry.hex}}>{selected===i?<span className="grid h-full place-items-center bg-white/35 font-bold text-slate-900">✓</span>:null}</span>
            </button>)}
          </div>
          <p className="mt-4 text-center text-base font-semibold text-slate-800">{active?.name || "Select a colour"}</p>
        </div>
      </div>
    </> : <p className="mt-2 text-sm text-slate-500">Colour options will appear when added in Admin Dashboard.</p>}
  </div>;
}

function colourHex(name) {
  const value=String(name||"").toLowerCase();
  if (/white|pearl|ivory/.test(value)) return "#f8f8f5";
  if (/silver|grey|gray|beige/.test(value)) return /silver/.test(value)?"#cbd0d5":/beige/.test(value)?"#c8b99f":"#858585";
  if (/red|maroon/.test(value)) return "#c91520";
  if (/blue/.test(value)) return "#24558b";
  if (/black/.test(value)) return "#202124";
  if (/green/.test(value)) return "#3f7654";
  if (/orange/.test(value)) return "#ed8127";
  if (/brown/.test(value)) return "#795548";
  if (/yellow|gold/.test(value)) return "#d6b64c";
  return "#d1d5db";
}
