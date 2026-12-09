import React,{useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {base44} from '@/api/base44Client';
import CarCard from '@/components/CarCard';
import CarPhoto from '@/components/CarPhoto';
import GalleryStrip from '@/components/GalleryStrip';
import Bike from '@/pages/Bike/Bike';
import ElectricVehicle from '@/pages/ElectricVehicle/ElectricVehicle';
import CommercialVehicle from '@/pages/CommercialVehicle/CommercialVehicle';
import {Search,ChevronRight,MapPin,ArrowRight,CarFront,Wallet,SlidersHorizontal,Newspaper,Star,ShieldCheck} from 'lucide-react';

const BRANDS=['Maruti Suzuki','Hyundai','Tata','Mahindra','Kia','Toyota','Honda','Renault','Skoda','Volkswagen','BMW','Mercedes-Benz','MG','Jeep','Citroen','Nissan','Audi','Volvo','Lexus','BYD','Porsche','Isuzu','Force Motors'];
const BUDGETS=[['Under ₹5 Lakh','0-500000'],['₹5 - 10 Lakh','500000-1000000'],['₹10 - 20 Lakh','1000000-2000000'],['₹20 - 30 Lakh','2000000-3000000'],['₹30 - 50 Lakh','3000000-5000000'],['Above ₹50 Lakh','5000000-999999999']];
export default function Home(){
 const [cars,setCars]=useState([]),[loading,setLoading]=useState(true),[budgetItems,setBudgetItems]=useState([]),[vehicleType,setVehicleType]=useState('Car'),[kind,setKind]=useState('New'),[query,setQuery]=useState(''),[searchFocused,setSearchFocused]=useState(false),[budget,setBudget]=useState(''),[body,setBody]=useState(''),[fuel,setFuel]=useState(''),[transmission,setTransmission]=useState(''),[city,setCity]=useState(()=>localStorage.getItem('showcardetail_city')||''),[state,setState]=useState(()=>localStorage.getItem('showcardetail_state')||'');
 useEffect(()=>{const syncLocation=()=>{setCity(localStorage.getItem('showcardetail_city')||'');setState(localStorage.getItem('showcardetail_state')||'');};window.addEventListener('storage',syncLocation);window.addEventListener('focus',syncLocation);window.addEventListener('showcardetail:locationchange',syncLocation);return()=>{window.removeEventListener('storage',syncLocation);window.removeEventListener('focus',syncLocation);window.removeEventListener('showcardetail:locationchange',syncLocation);};},[]);
 useEffect(()=>{base44.entities.Car.list('-created_date',500).then(d=>setCars(Array.isArray(d)?d:[])).catch(()=>setCars([])).finally(()=>setLoading(false));},[]);
 useEffect(()=>{base44.entities.GalleryImage.list('-created_date',300).then(d=>setBudgetItems((Array.isArray(d)?d:[]).filter(x=>String(x.section||'').toLowerCase()==='budget'))).catch(()=>setBudgetItems([]));},[]);
 const newCars=useMemo(()=>cars.filter(c=>String(c.condition||'').toLowerCase()==='new'),[cars]);
 const searchSuggestions=useMemo(()=>{const term=query.trim().toLowerCase();if(term.length<2)return [];const seen=new Set();return cars.filter(c=>String(c.condition||'').toLowerCase()==='new').filter(c=>{const label=[c.brand,c.name||c.model].filter(Boolean).join(' ').trim();const key=String(c.id||label).toLowerCase();if(!label||!label.toLowerCase().includes(term)||seen.has(key))return false;seen.add(key);return true;}).slice(0,7);},[cars,query]);
 const selectSearchSuggestion=car=>{const label=[car.brand,car.name||car.model].filter(Boolean).join(' ');window.location.href='/browse?q='+encodeURIComponent(label);};

 const normalize=v=>String(v||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const fuelOptions=['Petrol','Diesel','CNG','Electric','Hybrid'];
 const [selectedFuel,setSelectedFuel]=useState('Petrol');
 const fuelCars=useMemo(()=>newCars.filter(c=>normalize(c.fuel_type)===normalize(selectedFuel)).slice(0,4),[newCars,selectedFuel]);
 const DEFAULT_BUDGETS=[
  {title:'Under 5 Lakh',group:'under',mode:'price',min:0,max:500000,sort_order:0},
  {title:'5 - 10 Lakh',group:'under',mode:'price',min:500000,max:1000000,sort_order:1},
  {title:'10 - 20 Lakh',group:'above',mode:'price',min:1000000,max:2000000,sort_order:2},
  {title:'20 - 30 Lakh',group:'above',mode:'price',min:2000000,max:3000000,sort_order:3},
  {title:'30 - 50 Lakh',group:'above',mode:'price',min:3000000,max:5000000,sort_order:4},
  {title:'Above 50 Lakh',group:'above',mode:'price',min:5000000,max:999999999,sort_order:5}
 ];
 const configuredBudgets=useMemo(()=>{const saved=budgetItems.map(x=>{let cfg={};try{cfg=JSON.parse(x.description||'{}')}catch{}return {...cfg,...x,title:x.title,group:cfg.group||'under',mode:cfg.mode||'price',min:Number(cfg.min)||0,max:Number(cfg.max)||999999999,sort_order:Number(x.sort_order)||0};});const merged=DEFAULT_BUDGETS.map(d=>{const found=saved.find(x=>x.title===d.title&&x.group===d.group);return found?{...d,...found}:d;});const extras=saved.filter(x=>!DEFAULT_BUDGETS.some(d=>d.title===x.title&&d.group===x.group));return [...merged,...extras].filter(x=>x.active!==false).sort((a,b)=>a.sort_order-b.sort_order);},[budgetItems]);
 const [selectedBudget,setSelectedBudget]=useState('Under 5 Lakh');
 const currentBudgetOptions=configuredBudgets;
 const activeBudget=currentBudgetOptions.find(x=>x.title===selectedBudget)||currentBudgetOptions[0];
 const matchesBudget=(car,item)=>{const price=Number(car.price||0);if(price<item.min||price>=item.max)return false;const body=normalize(car.body_type);if(item.mode==='price')return true;if(item.mode==='luxury')return price>=item.min&&(String(car.tags||[]).join(' ').toLowerCase().includes('luxury')||price>=4000000);if(item.body==='suv')return body.includes('suv');if(item.body==='compact-suv')return body.includes('compact')&&body.includes('suv');if(item.body==='hatchback')return body.includes('hatch');if(item.body==='others')return !body.includes('suv')&&!body.includes('hatch');return true;};
 const budgetCars=useMemo(()=>activeBudget?newCars.filter(c=>matchesBudget(c,activeBudget)).slice(0,8):[],[newCars,activeBudget]);
 const popularNew=useMemo(()=>{const featured=newCars.filter(c=>c.is_popular===true);return (featured.length?featured:newCars).slice(0,8);},[newCars]);
 const comparePair=useMemo(()=>{const eligible=newCars.filter(c=>Number(c.price)>0);if(eligible.length<2)return [];let best=null;for(let i=0;i<eligible.length;i++){for(let j=i+1;j<eligible.length;j++){const a=eligible[i],b=eligible[j],difference=Math.abs(Number(a.price)-Number(b.price));const score=difference-(a.is_popular?1:0)-(b.is_popular?1:0);if(!best||score<best.score)best={cars:[a,b],score};}}return best?.cars||[];},[newCars]);



 const go=()=>{if(vehicleType!=='Car'){document.getElementById('vehicle-content')?.scrollIntoView({behavior:'smooth'});return;}const p=new URLSearchParams();p.set('condition',vehicleType==='Electric Vehicle'?'New':kind);if(query)p.set('q',query);if(city)p.set('city',city);if(state)p.set('state',state);if(vehicleType==='Electric Vehicle')p.set('fuel','Electric');else if(kind==='New'){if(budget)p.set('budget',budget);if(body)p.set('body',body);if(fuel)p.set('fuel',fuel);if(transmission)p.set('transmission',transmission);}window.location.href='/browse?'+p.toString();};
 const openUsedModel=(model)=>{window.location.href='/browse?'+new URLSearchParams({condition:'Used',q:model}).toString();};
 const selectClass='min-w-0 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-red-400';
 return <div className="min-h-screen bg-white text-slate-800">
  <section className="w-full bg-white">
   <div className="relative h-[300px] w-full overflow-hidden sm:h-[390px] lg:h-[460px]">
    <CarPhoto car={{body_type:"Luxury",image_url:"https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=2200&q=90"}} alt="Premium car on the road" className="absolute inset-0 h-full w-full object-cover object-center"/>
    <div className="absolute inset-0 bg-gradient-to-r from-black/45 via-black/10 to-transparent"/>
   </div>
   <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
    <div className="relative -mt-1 rounded-b-xl border border-slate-200 bg-white p-4 shadow-lg sm:p-6">
     <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
      <div className="flex flex-wrap items-center gap-4">
       {['Bike','Car','Commercial Vehicle','Electric Vehicle'].map(v=><button key={v} onClick={()=>{setVehicleType(v);setQuery('');setBudget('');setBody('');setFuel('');setTransmission('');}} className={'relative pb-2 text-sm font-bold '+(vehicleType===v?'text-red-600 after:absolute after:bottom-[-13px] after:left-0 after:h-0.5 after:w-full after:bg-red-600':'text-slate-500 hover:text-slate-800')}>{v}</button>)}
      </div>
      <div className="flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-right text-xs font-semibold text-red-700" aria-live="polite">
       <MapPin className="h-4 w-4 shrink-0"/><span>{state||'Select State'}{city?' · '+city:''}</span>
      </div>
     </div>
     <div className="relative">
      <form onSubmit={e=>{e.preventDefault();go();}} className="flex h-11 w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 focus-within:border-red-400 sm:h-12">
       <Search className="h-4 w-4 shrink-0 text-slate-500"/>
       <input value={query} onFocus={()=>setSearchFocused(true)} onBlur={()=>setTimeout(()=>{setSearchFocused(false);setQuery('');},150)} onChange={e=>setQuery(e.target.value)} placeholder="Search cars, e.g. BMW" aria-label="Search vehicles" autoComplete="off" className="w-full bg-transparent text-sm outline-none"/>
      </form>
      {searchFocused&&query.trim().length>=2&&<div className="absolute left-0 right-0 top-full z-[70] mt-2 max-h-72 overflow-y-auto rounded-lg border border-slate-200 bg-white py-2 shadow-xl">
       {searchSuggestions.length?searchSuggestions.map((car,i)=><button type="button" key={car.id||i} onMouseDown={e=>e.preventDefault()} onClick={()=>selectSearchSuggestion(car)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-red-50">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-600"><Search className="h-4 w-4"/></span>
        <span className="min-w-0"><span className="block truncate text-sm font-semibold text-slate-800">{[car.brand,car.name||car.model].filter(Boolean).join(' ')}</span><span className="block text-xs text-slate-500">{car.price?'₹'+Number(car.price).toLocaleString('en-IN'):'View details'}</span></span>
       </button>):<p className="px-4 py-4 text-sm text-slate-500">No matching vehicles found.</p>}
      </div>}
     </div>
     {vehicleType==='Car' ? <div className="mt-4 space-y-3">
      {kind==='New' && <div className="space-y-3">
       <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <select aria-label="Budget" value={budget} onChange={e=>setBudget(e.target.value)} className={selectClass}><option value="">Budget</option>{['Under ₹10L','₹10-20L','₹20-40L','₹40L+'].map(x=><option key={x} value={x}>{x}</option>)}</select>
        <select aria-label="Body type" value={body} onChange={e=>setBody(e.target.value)} className={selectClass}><option value="">Body Type</option>{['SUV','Sedan','Hatchback','Coupe','MUV','Convertible'].map(x=><option key={x}>{x}</option>)}</select>
        <select aria-label="Fuel type" value={fuel} onChange={e=>setFuel(e.target.value)} className={selectClass}><option value="">Fuel Type</option>{['Petrol','Diesel','Electric','Hybrid','CNG'].map(x=><option key={x}>{x}</option>)}</select>
        <select aria-label="Transmission" value={transmission} onChange={e=>setTransmission(e.target.value)} className={selectClass}><option value="">Transmission</option>{['Manual','Automatic'].map(x=><option key={x}>{x}</option>)}</select>
       </div>
       <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><span className="text-slate-500">Filter new cars by your preferences</span><button type="button" onClick={()=>{window.location.href='/browse?'+new URLSearchParams({condition:'New',filters:'1'}).toString();}} className="inline-flex items-center gap-1.5 font-semibold text-red-600 hover:underline"><SlidersHorizontal className="h-3.5 w-3.5"/> All Filters <ChevronRight className="h-3.5 w-3.5"/></button></div>
      </div>}
     </div> : <div className="mt-4 text-xs text-slate-500">Search vehicles by name, brand or model.</div>}
    </div>
   </div>
  </section>
  {vehicleType==='Bike' ? <div id="vehicle-content"><Bike embedded searchQuery={query}/></div> : vehicleType==='Electric Vehicle' ? <div id="vehicle-content"><ElectricVehicle embedded searchQuery={query}/></div> : vehicleType==='Commercial Vehicle' ? <div id="vehicle-content"><CommercialVehicle embedded searchQuery={query}/></div> : <div id="vehicle-content">
  <section className="mx-auto max-w-6xl px-4 py-9 sm:px-6">
   <SectionHeading title="Cars by Fuel Type" subtitle="Choose a fuel type to see matching cars"/>
   <div className="mb-5 flex flex-wrap gap-2">{fuelOptions.map(x=><button key={x} onClick={()=>setSelectedFuel(x)} className={'rounded-full border px-4 py-2 text-sm font-semibold '+(selectedFuel===x?'border-red-600 bg-red-600 text-white':'border-slate-200 bg-white text-slate-600')}>{x}</button>)}</div>
   {fuelCars.length?<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{fuelCars.map(car=><CarCard key={car.id} car={car}/>)}</div>:<EmptyCars label={selectedFuel+' cars'} to={'/browse?'+new URLSearchParams({condition:'New',fuel:selectedFuel})}/>}
   <div className="mt-4 text-right"><Link to={'/browse?'+new URLSearchParams({condition:'New',fuel:selectedFuel})} className="text-sm font-semibold text-red-600">View all {selectedFuel} cars →</Link></div>
  </section>
  <section className="mx-auto max-w-6xl px-4 py-9 sm:px-6">
   <SectionHeading title="Popular Cars by Budget" subtitle="Find your next car in the right price range"/>
   <div className="mb-5 flex flex-wrap gap-2">{currentBudgetOptions.map(item=><button type="button" key={item.id||item.title} onClick={()=>setSelectedBudget(item.title)} className={'rounded-full border px-4 py-2 text-sm font-semibold transition '+(activeBudget?.title===item.title?'border-red-600 bg-red-600 text-white':'border-slate-200 bg-white text-slate-600 hover:border-red-300')}>{item.title}</button>)}</div>
   {loading?<div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[1,2,3,4].map(x=><div key={x} className="h-64 animate-pulse rounded-lg bg-slate-100"/>)}</div>:budgetCars.length?<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{budgetCars.slice(0,4).map(car=><CarCard key={car.id} car={car}/>)}</div>:<EmptyCars label={activeBudget?.title||'budget'} to={'/browse?'+new URLSearchParams({condition:'New'}).toString()}/>}
   {activeBudget&&<div className="mt-4 text-right"><Link to={'/browse?'+new URLSearchParams(activeBudget.mode==='body'?{condition:'New',body:activeBudget.body==='compact-suv'?'CompactSUV':activeBudget.body==='others'?'SedanOthers':'SUV'}:{condition:'New',budget:activeBudget.min+'-'+activeBudget.max}).toString()} className="text-sm font-semibold text-red-600">View all {activeBudget.title} cars →</Link></div>}
  </section>
  <CarSection title="Popular New Cars" subtitle="Popular models from your car inventory" cars={popularNew} loading={loading} to="/browse?condition=New"/>
  <section className="border-y border-slate-100 bg-[#f7f8fa]"><div className="mx-auto max-w-6xl px-4 py-9 sm:px-6"><div className="mb-6 text-center"><p className="text-sm font-semibold text-red-600">Make the right choice</p><h2 className="mt-1 text-2xl font-bold text-slate-900">Compare Cars</h2><p className="mt-2 text-sm text-slate-600">Similar price range ki 2 cars ko compare karein</p></div>{comparePair.length===2?<><div className="relative grid grid-cols-2 gap-3 sm:gap-6"><div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><div className="aspect-[16/9] bg-slate-100"><CarPhoto car={comparePair[0]} alt={(comparePair[0].brand||'')+' '+(comparePair[0].name||comparePair[0].model||'')} className="h-full w-full object-cover"/></div><div className="p-3 sm:p-5"><p className="truncate text-xs font-semibold text-red-600">{comparePair[0].brand}</p><h3 className="mt-1 line-clamp-2 min-h-10 text-sm font-bold text-slate-900 sm:text-lg">{comparePair[0].name||comparePair[0].model}</h3><p className="mt-2 text-sm font-extrabold text-slate-900 sm:text-lg">₹{(Number(comparePair[0].price)/100000).toFixed(2)} Lakh</p></div></div><div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><div className="aspect-[16/9] bg-slate-100"><CarPhoto car={comparePair[1]} alt={(comparePair[1].brand||'')+' '+(comparePair[1].name||comparePair[1].model||'')} className="h-full w-full object-cover"/></div><div className="p-3 sm:p-5"><p className="truncate text-xs font-semibold text-red-600">{comparePair[1].brand}</p><h3 className="mt-1 line-clamp-2 min-h-10 text-sm font-bold text-slate-900 sm:text-lg">{comparePair[1].name||comparePair[1].model}</h3><p className="mt-2 text-sm font-extrabold text-slate-900 sm:text-lg">₹{(Number(comparePair[1].price)/100000).toFixed(2)} Lakh</p></div></div><div className="pointer-events-none absolute left-1/2 top-[42%] z-10 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-[#f7f8fa] bg-red-600 text-sm font-black text-white shadow-md sm:h-14 sm:w-14 sm:text-base">VS</div></div><div className="mt-6 text-center"><Link to={'/compare?car1='+encodeURIComponent(comparePair[0].id)+'&car2='+encodeURIComponent(comparePair[1].id)} className="inline-flex items-center justify-center gap-2 rounded-md bg-red-600 px-7 py-3 text-sm font-bold text-white transition hover:bg-red-700">Compare Now <ArrowRight className="h-4 w-4"/></Link></div></>:<div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-sm text-slate-500">Compare karne ke liye kam se kam 2 New Cars add karein.</div>}</div></section>
  <section className="bg-[#fff5f4]"><div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 py-8 sm:px-6 md:flex-row md:items-center"><div><p className="text-sm font-semibold text-red-600">Stay updated</p><h2 className="mt-1 text-2xl font-bold text-slate-900">Latest car news and expert reviews</h2><p className="mt-2 text-sm text-slate-600">Read the latest updates before you choose your next car.</p></div><Link to="/news-reviews" className="inline-flex items-center gap-2 self-start rounded-md bg-red-600 px-5 py-3 text-sm font-bold text-white md:self-center">Explore News & Reviews <Newspaper className="h-4 w-4"/></Link></div></section>
  <section className="overflow-hidden border-y border-slate-100 bg-[#f7f8fa]">
   <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
    <SectionHeading title="All Car Brands" subtitle="Explore car manufacturers"/>
    <div className="brand-marquee relative mx-auto max-w-full overflow-hidden" aria-label="All car brands">
     <div className="brand-marquee-track flex w-max items-center gap-4 py-2">
      {[...BRANDS,...BRANDS].map((b,i)=>{const domains={'Maruti Suzuki':'marutisuzuki.com','Hyundai':'hyundai.com','Tata':'tatamotors.com','Mahindra':'mahindra.com','Kia':'kia.com','Toyota':'toyotabharat.com','Honda':'hondacarindia.com','Renault':'renault.co.in','Skoda':'skoda-auto.co.in','Volkswagen':'volkswagen.co.in','BMW':'bmw.in','Mercedes-Benz':'mercedes-benz.co.in','MG':'mgmotor.co.in','Jeep':'jeep-india.com','Citroen':'citroen.in','Nissan':'nissan.in','Audi':'audi.in','Volvo':'volvocars.com','Lexus':'lexusindia.co.in','BYD':'byd.com','Porsche':'porsche.com','Isuzu':'isuzu.in','Force Motors':'forcemotors.com'};return <Link key={b+i} to={'/vehicle-category/cars-by-brand?brand='+encodeURIComponent(b)} className="group flex h-28 w-32 shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 shadow-sm transition hover:border-red-300 hover:shadow-md" aria-label={b}>
       <div className="grid h-14 w-20 place-items-center rounded-lg bg-white">
        <img src={'https://www.google.com/s2/favicons?domain='+domains[b]+'&sz=128'} alt={b+' logo'} loading="eager" referrerPolicy="no-referrer" className="h-11 w-11 object-contain" onError={e=>{e.currentTarget.style.display='none';e.currentTarget.nextSibling.style.display='grid';}}/>
        <span style={{display:'none'}} className="h-11 w-11 place-items-center rounded-full bg-slate-100 text-2xl font-extrabold text-slate-600">{b.slice(0,1)}</span>
       </div>
       <span className="w-full truncate text-center text-xs font-semibold text-slate-700 group-hover:text-red-600">{b}</span>
      </Link>})}
     </div>
    </div>
   </div>
   <style>{`@keyframes brand-marquee-right{from{transform:translateX(-50%)}to{transform:translateX(0)}}.brand-marquee-track{animation:brand-marquee-right 48s linear infinite;will-change:transform}.brand-marquee:hover .brand-marquee-track{animation-play-state:paused}@media(prefers-reduced-motion:reduce){.brand-marquee-track{animation:none}}`}</style>
  </section>
  </div>}
  {vehicleType==='Car' && <GalleryStrip />}
 </div>;
}
function EmptyCars({label,to}){return <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center"><p className="text-sm font-semibold text-slate-700">No {label} added yet</p><p className="mt-1 text-xs text-slate-500">Admin Dashboard → Cars mein matching cars add karein.</p><Link to={to} className="mt-3 inline-block text-sm font-semibold text-red-600">Browse matching cars →</Link></div>}
function SectionHeading({title,subtitle,action,to}){return <div className="mb-5 flex items-end justify-between gap-3"><div><h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{title}</h2><p className="mt-1 text-sm text-slate-500">{subtitle}</p></div>{action&&<Link to={to} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-red-600 hover:underline">{action}<ChevronRight className="h-4 w-4"/></Link>}</div>}
function CarSection({title,subtitle,cars,loading,to}){const list=cars.slice(0,4);return <section className="border-t border-slate-100 bg-white"><div className="mx-auto max-w-6xl px-4 py-9 sm:px-6"><SectionHeading title={title} subtitle={subtitle} action="View all cars" to={to}/>{loading?<div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[1,2,3,4].map(x=><div key={x} className="h-64 animate-pulse rounded-lg bg-slate-100"/>)}</div>:list.length?<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{list.map(c=><CarCard key={c.id} car={c}/>)}</div>:<div className="rounded-lg border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500">Cars will appear here when listings are added from the admin dashboard.</div>}</div></section>}
