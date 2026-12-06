import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ChevronUp, Star } from 'lucide-react';
import source from '@/data/fronx.json';

const valueFor = (item, index) => item.values?.[index] ?? '';
const priceValue = (value) => value || 'Price on request';
const colourHex = (name) => {
  const value = String(name || '').toLowerCase();
  if (/white|arctic/.test(value)) return '#f8f8f5';
  if (/silver/.test(value)) return '#cbd0d5';
  if (/grey|gray/.test(value)) return '#858585';
  if (/red/.test(value)) return '#c91520';
  if (/blue/.test(value)) return '#24558b';
  if (/black/.test(value)) return '#202124';
  if (/brown/.test(value)) return '#795548';
  return '#d1d5db';
};

export default function FronxPreview() {
  const [activeTab, setActiveTab] = useState('Overview');
  const [expanded, setExpanded] = useState(() => Object.fromEntries(source.specificationSections.map((section, index) => [index, true])));
  const [selectedColour, setSelectedColour] = useState(0);
  const nav = ['Overview', 'Variants', 'Specifications', 'Colours', 'User Reviews'];
  const scrollTo = (name) => {
    setActiveTab(name);
    document.getElementById(name.toLowerCase().replaceAll(' ', '-'))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const toggle = (index) => setExpanded(current => ({ ...current, [index]: !current[index] }));

  return <main className="min-h-screen bg-[#f7f8fa] text-slate-900">
    <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6">
      <div className="mb-4 text-sm text-slate-500">
        <Link to="/">Home</Link> / <Link to="/brand/maruti-suzuki">Maruti Suzuki</Link> / <span className="font-semibold text-slate-800">Fronx</span>
      </div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Maruti Suzuki Fronx</h1>
          <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">Explore Fronx price, variants, specifications, features and colours.</p>
        </div>
        <span className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Source data preview</span>
      </div>
      <nav className="sticky top-16 z-30 mt-5 flex gap-6 overflow-x-auto border-b border-slate-200 bg-white/95 px-2 shadow-sm backdrop-blur">
        {nav.map(name => <button key={name} onClick={() => scrollTo(name)} className={'whitespace-nowrap border-b-2 px-1 py-4 text-sm ' + (activeTab === name ? 'border-emerald-600 font-semibold text-emerald-700' : 'border-transparent text-slate-600 hover:text-slate-900')}>{name}</button>)}
      </nav>

      <section id="overview" className="mt-5 grid scroll-mt-36 gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-[1.15fr_1fr]">
        <div className="flex aspect-[16/10] items-center justify-center overflow-hidden rounded-xl bg-slate-50 p-3">
          {source.sourceImageUrls?.[0] && <img src={source.sourceImageUrls[0]} alt="Maruti Suzuki Fronx" className="max-h-full w-full object-contain" />}
        </div>
        <div className="flex flex-col justify-center p-2 sm:p-5">
          <p className="text-sm font-semibold text-slate-500">Maruti Suzuki Fronx Price</p>
          <h2 className="mt-2 text-3xl font-extrabold">{source.variants[0]?.sourceListedPrice || 'Price on request'}</h2>
          <p className="mt-1 text-sm text-slate-500">Starting price shown in the supplied source data</p>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[['Fuel', 'Petrol'], ['Variants', source.variants.length], ['Engine options', '1.2L / 1.0L Turbo'], ['Transmission', 'Manual']].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-sm font-semibold">{value}</p></div>)}
          </div>
          <div className="mt-5 rounded-xl bg-slate-50 p-4">
            <p className="text-sm font-bold">Variant-wise price and details</p>
            <p className="mt-1 text-sm text-slate-600">Select a variant below to review its complete specification column.</p>
          </div>
        </div>
      </section>

      <section id="variants" className="scroll-mt-36 py-10">
        <div className="mb-4"><h2 className="text-2xl font-bold">Maruti Suzuki Fronx Variants</h2><p className="mt-1 text-sm text-slate-600">{source.variants.length} variants available in the supplied source.</p></div>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {source.variants.map((variant, index) => <div key={variant.name} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 last:border-0">
            <div><h3 className="text-lg font-bold text-sky-700">{variant.name}</h3><p className="mt-1 text-sm text-slate-500">{[variant.fuelType, variant.engine, variant.transmission, variant.engineCapacity, variant.maxPower].filter(Boolean).join(' · ')}</p></div>
            <div className="text-right"><p className="font-bold">{priceValue(variant.sourceListedPrice)}</p><p className="text-xs text-slate-500">Source-listed price</p></div>
          </div>)}
        </div>
      </section>

      <section id="specifications" className="scroll-mt-36 border-t border-slate-200 py-10">
        <div className="mb-5"><h2 className="text-2xl font-bold">Fronx Specifications & Features</h2><p className="mt-1 text-sm text-slate-600">All source fields are included below. Every variant has its own column; swipe horizontally on smaller screens to view all columns.</p></div>
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <span className="font-semibold">Variant columns:</span>
          {source.variants.map((variant, index) => <span key={variant.name} className="rounded-full bg-slate-100 px-3 py-1.5">{index + 1}. {variant.name.replace(/^Fronx /, '')}</span>)}
        </div>
        <div className="space-y-3">
          {source.specificationSections.map((section, sectionIndex) => <div key={sectionIndex} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <button onClick={() => toggle(sectionIndex)} className="flex w-full items-center justify-between gap-3 bg-white p-4 text-left">
              <span><span className="block font-bold">{section.name}{section.sourceTableIndex != null ? ' · ' + (section.sourceTableIndex + 1) : ''}</span><span className="mt-1 block text-xs text-slate-500">{section.items.length} specification fields</span></span>
              {expanded[sectionIndex] ? <ChevronUp size={18}/> : <ChevronDown size={18}/>}
            </button>
            {expanded[sectionIndex] && <div className="overflow-x-auto border-t border-slate-100">
              <table className="w-full min-w-[1050px] border-collapse text-sm">
                <thead><tr className="bg-slate-50">
                  <th className="sticky left-0 z-10 min-w-[230px] border-b border-r border-slate-200 bg-slate-50 px-4 py-3 text-left font-semibold">Specification</th>
                  {source.variants.map(variant => <th key={variant.name} className="min-w-[205px] border-b border-r border-slate-200 px-4 py-3 text-left font-semibold">{variant.name.replace(/^Fronx /, '')}</th>)}
                </tr></thead>
                <tbody>{section.items.map((item, itemIndex) => <tr key={itemIndex} className="even:bg-slate-50/60">
                  <th className="sticky left-0 border-b border-r border-slate-100 bg-white px-4 py-3 text-left font-medium text-slate-600">{item.name.replace(/\s*\(Know More\)/g, '')}</th>
                  {source.variants.map((variant, variantIndex) => <td key={variant.name} className="border-b border-r border-slate-100 px-4 py-3 align-top text-slate-800">{valueFor(item, variantIndex) || <span className="text-slate-400">Not available in source</span>}</td>)}
                </tr>)}</tbody>
              </table>
            </div>}
          </div>)}
        </div>
      </section>

      <section id="colours" className="scroll-mt-36 border-t border-slate-200 py-10">
        <h2 className="text-2xl font-bold">Maruti Suzuki Fronx Colours</h2>
        <p className="mt-2 text-sm text-slate-600">Fronx is listed in {source.colours.length} colours in the supplied source.</p>
        <div className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex min-h-[250px] items-center justify-center bg-white p-6 sm:min-h-[340px]">
            <img src={source.sourceImageUrls?.[0]} alt={'Fronx ' + source.colours[selectedColour]} className="max-h-[300px] w-full object-contain"/>
          </div>
          <div className="bg-slate-50 px-4 py-6 text-center sm:px-8">
            <div className="flex flex-wrap items-center justify-center gap-3">{source.colours.map((name, index) => <button key={name} type="button" title={name} aria-label={name} onClick={() => setSelectedColour(index)} className={'flex h-11 w-11 items-center justify-center rounded-xl border bg-white shadow-sm ' + (selectedColour === index ? 'border-slate-500 ring-2 ring-slate-300' : 'border-slate-200')}><span className="h-8 w-8 rounded-lg border border-black/10" style={{ backgroundColor: colourHex(name) }}>{selectedColour === index ? <span className="grid h-full place-items-center text-slate-700">✓</span> : null}</span></button>)}</div>
            <p className="mt-4 text-lg font-medium text-slate-800">{source.colours[selectedColour]}</p>
            <p className="mt-1 text-xs text-slate-500">Colour-specific images were not included in the supplied source.</p>
          </div>
        </div>
      </section>

      <section id="user-reviews" className="scroll-mt-36 border-t border-slate-200 py-10">
        <h2 className="text-2xl font-bold">Source Review Ratings</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {source.reviewSummary.map(item => <div key={item.variantIndex} className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm font-semibold">{source.variants[item.variantIndex]?.name}</p>
            <p className="mt-3 flex items-center gap-2 text-lg font-bold text-amber-600"><Star size={18} fill="currentColor"/>{item.overall}</p>
          </div>)}
        </div>
        <p className="mt-3 text-xs text-slate-500">Ratings are reproduced from the supplied HTML snapshot and are not live-verified user ratings.</p>
      </section>
      <div className="mb-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        This page uses supplied source data only. Some source values are blank, and the listed prices, EMI and ratings may need verification. No backend or database records are read or changed.
      </div>
      <div className="pb-8 text-center text-xs text-slate-400">Source: {source.sourceFile} · Frontend-only preview</div>
    </div>
  </main>;
}
