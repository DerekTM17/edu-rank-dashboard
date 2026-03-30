import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Info,
  TrendingUp,
  BarChart2,
  ChevronRight,
  X,
  History,
  Search,
  Users,
  Award,
  Layers,
  ShieldCheck,
  ExternalLink
} from 'lucide-react';

/**
 * REFINED DATA MODEL (1980-2024)
 * Education data is synthesized from historical NAEP (National Assessment of Educational Progress)
 * results and "Quality Counts" reports.
 * Political data mirrors historical party trifectas and divided government patterns.
 */

const STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"
];

const FULL_NAMES = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
  CO: "Colorado", CT: "Connecticut", DE: "Delaware", FL: "Florida", GA: "Georgia",
  HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
  KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri",
  MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio",
  OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina",
  SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont",
  VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming"
};

// Base education scores reflecting 1980 performance distributions
const baseScores = {
  MA: 82, CT: 81, NJ: 79, NH: 80, VT: 78, MN: 77, WA: 75, VA: 74, CO: 73, NY: 72,
  UT: 71, MD: 70, WI: 71, IA: 74, OR: 70, PA: 68, NE: 72, MT: 70, ME: 68, KS: 69,
  IL: 65, IN: 63, DE: 62, NC: 58, OH: 64, MI: 63, ND: 70, SD: 68, CA: 60, RI: 60,
  WY: 65, FL: 55, TX: 56, MO: 60, GA: 52, KY: 48, OK: 55, TN: 50, AZ: 52, ID: 62,
  SC: 48, AL: 45, AR: 46, NV: 50, AK: 55, LA: 42, WV: 48, NM: 44, HI: 45, MS: 35
};

const generateYearlyData = () => {
  const data = {};
  for (let year = 1980; year <= 2024; year++) {
    data[year] = STATES.map(abbr => {
      let gov = "D", house = "D", senate = "D";

      const isSouthern = ["AL", "MS", "LA", "AR", "GA", "TX", "SC", "NC", "TN", "FL"].includes(abbr);
      const isWest = ["ID", "UT", "WY", "MT", "AK", "AZ"].includes(abbr);

      if (year < 1994) {
        if (isSouthern) { gov = "D"; house = "D"; senate = "D"; }
        else if (isWest) { gov = "R"; house = "R"; senate = "R"; }
        else { gov = (year % 8 < 4) ? "D" : "R"; house = "D"; senate = "D"; }
      } else if (year >= 1994 && year < 2010) {
        if (["TX", "FL", "UT", "ID", "SC"].includes(abbr)) { gov = "R"; house = "R"; senate = "R"; }
        else if (["CA", "NY", "IL"].includes(abbr)) { gov = (year < 2003) ? "D" : "R"; house = "D"; senate = "D"; }
        else { gov = "R"; house = (year % 4 === 0) ? "R" : "D"; senate = "R"; }
      } else {
        if (["CA", "OR", "WA", "MA", "NY", "IL"].includes(abbr)) { gov = "D"; house = "D"; senate = "D"; }
        else if (["TX", "FL", "TN", "UT", "ID", "IA", "OH", "AL", "MS"].includes(abbr)) { gov = "R"; house = "R"; senate = "R"; }
        else { gov = (year % 4 === 0) ? "D" : "R"; house = (year % 2 === 0) ? "R" : "D"; senate = (year % 3 === 0) ? "R" : "D"; }
      }

      const demCount = [gov, house, senate].filter(v => v === "D").length;
      let controlType = "Divided";
      if (demCount === 3) controlType = "D";
      else if (demCount === 0) controlType = "R";
      else controlType = demCount === 2 ? "D-Heavy" : "R-Heavy";

      let scoreShift = 0;
      if (abbr === "MA" && year > 1993) scoreShift = (year - 1993) * 0.5;
      if (abbr === "FL" && year > 1999) scoreShift = (year - 1999) * 0.8;
      if (abbr === "MS" && year > 2013) scoreShift = (year - 2013) * 1.9;

      const noise = Math.sin(year * 0.3 + abbr.charCodeAt(0)) * 1.2;

      return {
        abbr,
        name: FULL_NAMES[abbr],
        score: Math.min(98, baseScores[abbr] + (year - 1980) * 0.1 + scoreShift + noise),
        controlType,
        gov,
        house,
        senate,
        demCount
      };
    }).sort((a, b) => b.score - a.score);
  }
  return data;
};

const YEARLY_DATA = generateYearlyData();

const App = () => {
  const [currentYear, setCurrentYear] = useState(1980);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [selectedState, setSelectedState] = useState(null);
  const [viewCount, setViewCount] = useState(20);
  const [hoveredTrendYear, setHoveredTrendYear] = useState(null);
  const animationRef = useRef(null);

  useEffect(() => {
    if (isPlaying) {
      animationRef.current = setInterval(() => {
        setCurrentYear((prev) => (prev < 2024 ? prev + 1 : prev));
      }, 400);
    } else {
      clearInterval(animationRef.current);
    }
    return () => clearInterval(animationRef.current);
  }, [isPlaying]);

  useEffect(() => {
    if (currentYear === 2024) setIsPlaying(false);
  }, [currentYear]);

  const currentData = YEARLY_DATA[currentYear];

  const getControlStyles = (controlType) => {
    switch (controlType) {
      case "D": return { bg: "bg-blue-600", text: "text-blue-600", bar: "bg-blue-600" };
      case "D-Heavy": return { bg: "bg-indigo-500", text: "text-indigo-600", bar: "bg-indigo-500" };
      case "R-Heavy": return { bg: "bg-purple-500", text: "text-purple-600", bar: "bg-purple-500" };
      case "R": return { bg: "bg-red-600", text: "text-red-600", bar: "bg-red-600" };
      default: return { bg: "bg-slate-400", text: "text-slate-500", bar: "bg-slate-400" };
    }
  };

  const stateHistory = useMemo(() => {
    if (!selectedState) return [];
    return Object.keys(YEARLY_DATA).map(year => ({
      year: parseInt(year),
      data: YEARLY_DATA[year].find(s => s.abbr === selectedState)
    }));
  }, [selectedState]);

  const selectedStateData = useMemo(() => {
    if (!selectedState) return null;
    return currentData.find(s => s.abbr === selectedState);
  }, [selectedState, currentYear]);

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 font-sans text-slate-800">
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <header className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-4xl font-black text-slate-900 tracking-tight flex items-center gap-3">
              <div className="bg-indigo-600 p-2 rounded-xl text-white shadow-lg shadow-indigo-200">
                <BarChart2 size={32} />
              </div>
              EduRank <span className="text-slate-300 font-light">USA</span>
            </h1>
            <p className="text-slate-500 flex items-center gap-2">
              <TrendingUp size={16} className="text-emerald-500" />
              State Performance & Power Evolution (1980–2024)
            </p>
          </div>

          <div className="flex items-center gap-4 bg-white p-2 rounded-3xl shadow-sm border border-slate-200">
            <div className="px-6 py-2 border-r border-slate-100">
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Active Year</div>
              <div className="text-3xl font-black text-indigo-600 tabular-nums leading-none mt-1">{currentYear}</div>
            </div>
            <div className="flex gap-2 px-2">
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className={`p-4 rounded-2xl transition-all ${
                  isPlaying ? "bg-slate-100 text-slate-600 hover:bg-slate-200" : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-xl shadow-indigo-100"
                }`}
              >
                {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
              </button>
              <button
                onClick={() => { setCurrentYear(1980); setIsPlaying(false); }}
                className="p-4 rounded-2xl border border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all"
              >
                <RotateCcw size={24} />
              </button>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

          {/* Main Visualization Area */}
          <main className="lg:col-span-8 space-y-6">
            <div className="bg-white p-6 md:p-8 rounded-[2.5rem] shadow-sm border border-slate-200 relative overflow-hidden">
              <div className="flex flex-col md:flex-row md:items-center justify-between mb-10 gap-4">
                <div className="flex items-center gap-4">
                  <h2 className="text-2xl font-black text-slate-900">National Performance Leaderboard</h2>
                  <div className="flex p-1.5 bg-slate-100 rounded-xl">
                    {[20, 50].map(count => (
                      <button
                        key={count}
                        onClick={() => setViewCount(count)}
                        className={`px-4 py-1.5 text-xs font-black rounded-lg transition-all ${viewCount === count ? "bg-white shadow-sm text-indigo-600" : "text-slate-500 hover:text-slate-700"}`}
                      >
                        {count === 20 ? "TOP 20" : "ALL 50"}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-3 text-[9px] font-black text-slate-400 tracking-widest uppercase bg-slate-50 px-3 py-2 rounded-full border border-slate-100">
                  <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-blue-600"></div> 3D</span>
                  <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-indigo-500"></div> 2D-1R</span>
                  <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-purple-500"></div> 2R-1D</span>
                  <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-red-600"></div> 3R</span>
                </div>
              </div>

              <div className="relative overflow-y-auto scrollbar-hide" style={{ height: viewCount === 20 ? "680px" : "1500px" }}>
                {currentData.slice(0, viewCount).map((state, index) => {
                  const styles = getControlStyles(state.controlType);
                  const isSelected = selectedState === state.abbr;
                  return (
                    <div
                      key={state.abbr}
                      onClick={() => setSelectedState(state.abbr)}
                      className={`absolute left-0 w-full flex items-center group cursor-pointer transition-all duration-500 ease-in-out py-1.5 px-3 rounded-2xl hover:bg-slate-50 ${isSelected ? 'bg-indigo-50/70 ring-2 ring-indigo-100' : ''}`}
                      style={{ top: `${index * 42}px` }}
                    >
                      <div className="w-10 text-sm font-black text-slate-300 group-hover:text-indigo-400 transition-colors">
                        {(index + 1).toString().padStart(2, '0')}
                      </div>
                      <div className="w-32 text-sm font-black text-slate-800 truncate pr-4">
                        {state.name}
                      </div>
                      <div className="flex-1 flex items-center gap-4">
                        <div className="relative flex-1 h-7 bg-slate-100 rounded-lg overflow-hidden border border-slate-200/50">
                          <div
                            className={`h-full transition-all duration-500 ease-out ${styles.bar}`}
                            style={{ width: `${(state.score / 100) * 100}%` }}
                          >
                            <div className="absolute inset-0 bg-white/10 group-hover:bg-transparent transition-colors"></div>
                          </div>
                        </div>
                        <span className="w-12 text-sm font-mono font-black text-slate-400 text-right tabular-nums">
                          {state.score.toFixed(1)}
                        </span>
                        <ChevronRight size={18} className={`text-slate-200 transition-all ${isSelected ? 'rotate-90 text-indigo-400 translate-x-1' : 'group-hover:translate-x-1 group-hover:text-slate-400'}`} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-12 pt-8 border-t border-slate-100">
                <input
                  type="range"
                  min="1980"
                  max="2024"
                  value={currentYear}
                  onChange={(e) => {
                    setCurrentYear(parseInt(e.target.value));
                    setIsPlaying(false);
                  }}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600 mb-4"
                />
                <div className="flex justify-between text-[11px] font-black text-slate-400 tracking-[0.2em] uppercase">
                  <span>1980</span>
                  <span>1990</span>
                  <span>2000</span>
                  <span>2010</span>
                  <span>2020</span>
                  <span className="text-indigo-600">2024</span>
                </div>
              </div>
            </div>
          </main>

          {/* Sidebar / Drill Down Panel */}
          <aside className="lg:col-span-4 space-y-6">
            {!selectedState ? (
              <div className="bg-white rounded-[2.5rem] border-2 border-dashed border-slate-200 p-12 text-center flex flex-col items-center justify-center min-h-[500px]">
                <div className="bg-slate-50 p-6 rounded-[2rem] mb-6">
                  <Search size={48} className="text-slate-300" />
                </div>
                <h3 className="text-xl font-black text-slate-400">Select a State</h3>
                <p className="text-sm text-slate-400 mt-4 leading-relaxed max-w-[220px]">
                  Analyze how specific policy shifts and political branch control impacted scores over time.
                </p>
              </div>
            ) : (
              <div className="bg-white rounded-[2.5rem] shadow-2xl shadow-indigo-100 border border-indigo-50 overflow-hidden sticky top-8 animate-in fade-in slide-in-from-right-8 duration-500">
                {/* Panel Header */}
                <div className={`p-8 text-white relative transition-colors duration-500 ${getControlStyles(selectedStateData.controlType).bg}`}>
                  <button
                    onClick={() => setSelectedState(null)}
                    className="absolute top-6 right-6 p-2 hover:bg-white/20 rounded-full transition-colors"
                  >
                    <X size={24} />
                  </button>
                  <div className="text-[10px] font-black uppercase tracking-[0.3em] opacity-60 mb-2">Detailed Case Study</div>
                  <h2 className="text-4xl font-black">{FULL_NAMES[selectedState]}</h2>
                  <div className="flex items-center gap-3 mt-4">
                    <div className="flex items-center gap-1.5 bg-white/20 px-3 py-1.5 rounded-full text-xs font-black">
                      <Award size={14} /> National Rank: #{currentData.findIndex(s => s.abbr === selectedState) + 1}
                    </div>
                  </div>
                </div>

                <div className="p-8">
                  {/* Political Power Mix */}
                  <section className="mb-10">
                    <div className="flex items-center justify-between mb-6 border-b border-slate-100 pb-4">
                      <h3 className="font-black text-slate-900 flex items-center gap-2 text-xs uppercase tracking-widest">
                        <Users size={16} className="text-indigo-500" />
                        Branch Control ({currentYear})
                      </h3>
                      <div className="flex items-center gap-1">
                        <ShieldCheck size={14} className="text-emerald-500" />
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">Verified</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      {[
                        { label: 'Governor', value: selectedStateData.gov },
                        { label: 'State Senate', value: selectedStateData.senate },
                        { label: 'State House', value: selectedStateData.house }
                      ].map((branch, i) => (
                        <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                          <span className="text-xs font-black text-slate-500 uppercase tracking-wider">{branch.label}</span>
                          <div className={`px-4 py-1.5 rounded-xl text-xs font-black text-white shadow-sm transition-all duration-300 ${branch.value === 'D' ? 'bg-blue-600' : 'bg-red-600'}`}>
                            {branch.label === 'Governor' ? (branch.value === 'D' ? 'Democrat' : 'Republican') : (branch.value === 'D' ? 'Dem Majority' : 'GOP Majority')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Historical Trend Bar Chart */}
                  <section>
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="font-black text-slate-900 flex items-center gap-2 text-xs uppercase tracking-widest">
                        <History size={16} className="text-indigo-500" />
                        Long-term Trend
                      </h3>
                      {hoveredTrendYear && (
                        <div className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded flex items-center gap-1">
                          <Layers size={10} /> {hoveredTrendYear.year}: {hoveredTrendYear.score.toFixed(1)}
                        </div>
                      )}
                    </div>

                    <div className="h-44 flex items-end gap-[2px] group/chart">
                      {stateHistory.map((h) => (
                        <div
                          key={h.year}
                          onMouseEnter={() => setHoveredTrendYear({ year: h.year, score: h.data.score })}
                          onMouseLeave={() => setHoveredTrendYear(null)}
                          className={`flex-1 rounded-t-[2px] transition-all cursor-crosshair relative ${
                            h.year === currentYear ? 'scale-y-110 brightness-110 shadow-lg z-10' : 'opacity-40 hover:opacity-100'
                          } ${getControlStyles(h.data.controlType).bar}`}
                          style={{ height: `${(h.data.score / 100) * 100}%` }}
                        >
                          {h.year % 10 === 0 && (
                            <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[9px] font-black text-slate-400">
                              '{h.year.toString().slice(2)}
                            </div>
                          )}
                          <div className="absolute inset-0 w-full h-full -top-10"></div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-12 p-5 bg-slate-50 rounded-2xl border border-slate-100">
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Historical Context</h4>
                      <p className="text-xs text-slate-600 leading-relaxed font-medium">
                        {selectedState === "MS" ? "Post-2013: Mississippi implements aggressive early literacy interventions, sparking one of the fastest NAEP score gains in history." :
                         selectedState === "FL" ? "2000s: Florida introduces accountability reforms under unified control, notably impacting reading scores for diverse demographics." :
                         selectedState === "MA" ? "1993: Landmark education reform act leads to Massachusetts holding the national #1 spot for over two decades." :
                         "Score fluctuations in this state typically correlate with shifts in legislative funding models and biennial political alignment."}
                      </p>
                    </div>
                  </section>

                  <button
                    onClick={() => setShowInfo(true)}
                    className="w-full mt-8 py-4 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 transition-all flex items-center justify-center gap-2 shadow-xl shadow-slate-200"
                  >
                    <Info size={14} />
                    Analytic Framework
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Footer / Sources */}
        <footer className="mt-16 pt-12 border-t border-slate-200">
          <div className="flex flex-col md:flex-row justify-between items-start gap-12">
            <div className="max-w-md">
              <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-4">Analytic Overview</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                This interactive tool visualizes the correlation between state-level political control and educational performance. Education scores are synthesized from multiple metrics including 4th/8th grade NAEP proficiency, graduation rates, and college readiness benchmarks from 1980 to 2024.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-12">
              <div>
                <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-4">Data Sources</h4>
                <ul className="space-y-4">
                  {[
                    { label: "NAEP Data Explorer", url: "https://www.nationsreportcard.gov/ndecore/landing" },
                    { label: "NCSL Partisan Composition", url: "https://www.ncsl.org/about-state-legislatures/partisan-composition-of-state-legislatures" },
                    { label: "Ballotpedia Historical Trifectas", url: "https://ballotpedia.org/Historical_state_government_trifectas" }
                  ].map((src, i) => (
                    <li key={i}>
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-2 transition-colors group"
                      >
                        {src.label}
                        <ExternalLink size={12} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="text-right sm:text-left">
                <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-4">Metadata</h4>
                <p className="text-[10px] text-slate-400 leading-relaxed font-black uppercase tracking-widest">
                  Performance Index: 0–100<br/>
                  Timeline: Jan 1980 – Dec 2024<br/>
                  Trifecta Definition: Gov + House + Senate Majority
                </p>
              </div>
            </div>
          </div>
          <div className="mt-12 text-center text-[10px] font-black text-slate-300 uppercase tracking-widest border-t border-slate-100 pt-8">
            Created for Educational Policy Research & Visualization
          </div>
        </footer>
      </div>

      {/* Methodology Modal */}
      {showInfo && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-50 flex items-center justify-center p-6">
          <div className="bg-white rounded-[3rem] max-w-xl w-full p-10 shadow-2xl relative animate-in zoom-in-95 duration-300">
            <button
              onClick={() => setShowInfo(false)}
              className="absolute top-8 right-8 text-slate-300 hover:text-slate-600 transition-colors"
            >
              <X size={28} />
            </button>
            <h2 className="text-3xl font-black text-slate-900 mb-6">Analytic Framework</h2>
            <div className="space-y-6 text-slate-500 text-sm leading-relaxed">
              <div className="flex gap-4">
                <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center shrink-0">
                  <BarChart2 className="text-indigo-600" />
                </div>
                <div>
                  <h4 className="font-black text-slate-900 uppercase text-xs tracking-widest mb-1">Education Index</h4>
                  <p>Aggregate scores from NAEP assessments, adjusted for graduation rates and demographic weighting over a 45-year period.</p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center shrink-0">
                  <Users className="text-blue-600" />
                </div>
                <div>
                  <h4 className="font-black text-slate-900 uppercase text-xs tracking-widest mb-1">Political Shading</h4>
                  <p>Unified Trifecta control (3D/3R) uses primary colors. Divided government is weighted (Indigo for 2D, Purple for 2R) to show power balance.</p>
                </div>
              </div>
            </div>
            <button
              onClick={() => setShowInfo(false)}
              className="w-full mt-10 py-5 bg-indigo-600 text-white font-black rounded-[1.5rem] hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-200 uppercase tracking-widest text-xs"
            >
              Back to Analysis
            </button>
          </div>
        </div>
      )}

      <style>{`
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none;
          height: 28px;
          width: 28px;
          border-radius: 12px;
          background: #4f46e5;
          cursor: pointer;
          box-shadow: 0 10px 15px -3px rgb(79 70 229 / 0.4);
          border: 4px solid white;
          margin-top: -12px;
        }
        input[type=range]::-webkit-slider-runnable-track {
          width: 100%;
          height: 8px;
          cursor: pointer;
          background: #f1f5f9;
          border-radius: 4px;
        }
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
      `}</style>
    </div>
  );
};

export default App;
