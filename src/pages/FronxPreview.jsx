import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ChevronUp, Info } from 'lucide-react';
import source from '@/data/fronx.json';

const valueFor = (item, index) => item.values?.[index] ?? '';

export default function FronxPreview() {
  const [activeVariant, setActiveVariant] = useState(0);
  const [expanded, setExpanded] = useState({});
  const variant = source.variants[activeVariant];
  const finance = source.financeSourceText.find(item => item.variantIndex === activeVariant)?.text || 'EMI not available in source';
  const groupedSpecs = useMemo(() => source.specificationSections.map((section, index) => ({
    ...section,
    key: `${section.name}-${section.sourceTableIndex}-${index}`,
    items: section.items.map(item => ({ label: item.name.replace(/\\s*\\(Know More\\)/g, ''), value: valueFor(item, activeVariant) }))
  })), [activeVariant]);
  const toggle = key => setExpanded(current => ({ ...current, [key]: !current[key] }));

  return <main className="min-h-screen bg-[#f7f8fa] text-slate-900">
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <Link to="/brand/maruti-suzuki" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-red-600"><ArrowLeft size={16}/> Maruti Suzuki Cars</Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-widest text-red-600">Maruti Suzuki · Source-data preview</p><h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Maruti Suzuki Fronx</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">Available specifications from the supplied comparison HTML. This preview is frontend-only; it does not save or change backend/database records.</p></div>
        <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">Data needs verification</span>
      </div>
      <section className="mt-6 grid gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-[1.1fr_1fr]">
        <div className="flex min-h-[250px] items-center justify-center rounded-xl bg-slate-50 p-4"><img src={source.sourceImageUrls?.[0]} alt="Maruti Suzuki Fronx exterior" className="max-h-[300px] w-full object-contain" /></div>
        <div className="flex flex-col justify-center p-2 sm:p-4"><h2 className="text-xl font-bold">Available in this HTML</h2><div className="mt-4 grid grid-cols-2 gap-3">{[['Variants found',source.variants.length],['Colour names',source.colours.length],['Specification groups',source.specificationSections.length],['Image URLs',source.sourceImageUrls.length]].map(([label,value])=><div key={label} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p></div>)}</div><p className="mt-4 text-xs leading-5 text-slate-500">Only one Fronx exterior image URL was found. It is not a complete gallery.</p></div>
      </section>
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-extrabold">Fronx Variants</h2><p className="mt-1 text-sm text-slate-500">Select a variant to view its extracted specifications.</p></div><span className="text-xs text-slate-500">{activeVariant + 1} / {source.variants.length}</span></div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{source.variants.map((item, index) => <button key={item.name} onClick={() => setActiveVariant(index)} className={`rounded-xl border p-3 text-left transition ${activeVariant === index ? 'border-red-500 bg-red-50 ring-1 ring-red-200' : 'border-slate-200 hover:border-slate-400'}`}><p className="text-sm font-bold">{item.name.replace('Fronx ', '')}</p><p className="mt-2 text-lg font-extrabold">{item.sourceListedPrice || 'Price not available'}</p><p className="mt-1 text-xs text-slate-500">{item.engine} · {item.transmission}</p></button>)}</div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{[['Engine capacity',variant.engineCapacity],['Max power',variant.maxPower],['Fuel type',variant.fuelType],['Transmission',variant.transmission],['Source EMI',finance]].map(([label,value])=><div key={label} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-semibold">{value || '—'}</p></div>)}</div>
      </section>
      <section className="mt-6 space-y-3">
        <div><h2 className="text-xl font-extrabold">Specifications & Features</h2><p className="mt-1 text-sm text-slate-500">Blank values are shown as “Not available in source”; no values have been assumed.</p></div>
        {groupedSpecs.map((section, index) => <div key={section.key} className="overflow-hidden rounded-xl border border-slate-200 bg-white"><button onClick={() => toggle(section.key)} className="flex w-full items-center justify-between gap-3 p-4 text-left"><span><span className="block font-bold">{section.name} · Group {index + 1}</span><span className="mt-1 block text-xs text-slate-500">{section.items.length} fields</span></span>{expanded[section.key] ? <ChevronUp size={18}/> : <ChevronDown size={18}/>}</button>{expanded[section.key] && <div className="border-t border-slate-100"><div className="grid grid-cols-1 sm:grid-cols-2">{section.items.map(item => <div key={item.label} className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-3 border-b border-slate-100 px-4 py-3 text-sm"><span className="text-slate-500">{item.label}</span><span className="font-medium text-slate-800">{item.value || <span className="text-slate-400">Not available in source</span>}</span></div>)}</div></div>}</div>)}
      </section>
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><h2 className="text-xl font-extrabold">Available Colours</h2><p className="mt-1 text-sm text-slate-500">Only colour names were present; individual colour photos were not found.</p><div className="mt-4 flex flex-wrap gap-3">{source.colours.map((name,index)=><div key={name} className="flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-sm"><span className="h-5 w-5 rounded-full border border-black/10" style={{backgroundColor:['#24558b','#f8f8f5','#cbd0d5','#858585','#795548','#c91520','#202124'][index]}}/>{name}</div>)}</div></section>
      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-extrabold">Source review ratings</h2><div className="mt-3 space-y-2">{source.reviewSummary.map(item=><div key={item.variantIndex} className="flex justify-between gap-3 border-b border-slate-100 py-2 text-sm"><span>{source.variants[item.variantIndex]?.name}</span><strong>{item.overall}</strong></div>)}</div><p className="mt-2 text-xs text-slate-500">Ratings are shown as captured in the supplied HTML, not verified live ratings.</p></div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5"><div className="flex items-center gap-2 font-bold text-amber-900"><Info size={18}/> Source limitations</div><ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-amber-900"><li>Only 4 Fronx variants were found; all current variants are not confirmed.</li><li>Only one exterior image URL was found; no full gallery.</li><li>Brochure button text exists, but no PDF URL was found.</li><li>Some specification fields are blank in the source.</li><li>Prices, EMI and ratings are source snapshots and need checking before publishing.</li></ul></div>
      </section>
      <p className="mt-6 text-center text-xs text-slate-400">Source: {source.sourceFile} · {source.sourceType} · Frontend preview only</p>
    </div>
  </main>;
}
