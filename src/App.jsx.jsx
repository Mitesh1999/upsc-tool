import { useState, useEffect, useRef } from "react";

const PRESETS = [
  { label: "Inflation Targeting", exam: "UPSC", lang: "English", directive: "Critically examine", paper: "GS III", topic: "Indian Economy — Efficacy of inflation-targeting in India post-Flexible Inflation Targeting framework" },
  { label: "Cooperative Federalism", exam: "GPSC", lang: "Hindi", directive: "Analyze", paper: "GS II", topic: "Cooperative federalism and fiscal transfers (15th Finance Commission)" },
  { label: "Urban Floods", exam: "UPSC", lang: "Gujarati", directive: "Discuss", paper: "GS I", topic: "Urban floods — causes, governance gaps, and mitigation strategy" },
  { label: "Judicial Activism", exam: "UPSC", lang: "English", directive: "Evaluate", paper: "GS II", topic: "Indian Polity — Role and limits of judicial activism" },
  { label: "EIA Framework", exam: "UPSC", lang: "English", directive: "Critically examine", paper: "GS III", topic: "Environment — Efficacy of EIA framework in India" },
  { label: "Women Empowerment", exam: "GPSC", lang: "Gujarati", directive: "Discuss", paper: "GS I", topic: "Social Issues — Women empowerment through SHGs and MGNREGA" },
];

const TIMER_TOTAL = 7 * 60;
const TABS = ["Generate", "Manual", "Upload & Evaluate"];
const TAG_META = {
  strong:  { icon: "✅", label: "Strong" },
  weak:    { icon: "⚠️", label: "Weak" },
  missing: { icon: "❌", label: "Missing" },
  improve: { icon: "💡", label: "Improve" },
};

async function callGemini(prompt, maxTokens = 2048) {
  const res = await fetch("/api/gemini", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, maxTokens }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.text || "";
}

async function callGeminiWithFile(prompt, imageData, mimeType) {
  const res = await fetch("/api/gemini", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, imageData, mimeType, maxTokens: 4096 }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.text || "";
}

async function tavilySearch(query) {
  try {
    const res = await fetch("/api/tavily", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    return await res.json();
  } catch { return null; }
}

function safeParseJSON(raw) {
  if (!raw?.trim()) throw new Error("Empty response");
  const clean = raw.replace(/```json[\s\S]*?```/g, s => s.replace(/```json|```/g, ""))
                   .replace(/```[\s\S]*?```/g, s => s.replace(/```/g, "")).trim();
  const s = clean.indexOf("{"), e = clean.lastIndexOf("}");
  if (s === -1 || e === -1) throw new Error("No JSON found — please try again.");
  try { return JSON.parse(clean.slice(s, e + 1)); }
  catch { throw new Error("Parse error — please try again."); }
}

function langNote(l) {
  if (l === "Gujarati") return "IMPORTANT: Write ALL JSON string values in Gujarati script (ગુજરાતી). JSON keys stay in English.";
  if (l === "Hindi") return "IMPORTANT: Write ALL JSON string values in Hindi (हिंदी). JSON keys stay in English.";
  return "Write all string values in English.";
}

function SourcesPanel({ sources }) {
  const [open, setOpen] = useState(false);
  if (!sources?.length) return null;
  return (
    <div style={{ background:"#0c1a2e", border:"1px solid #1e3a5f", borderRadius:10, padding:"12px 16px", marginTop:14 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:open?10:0 }}>
        <span style={{ fontSize:11, color:"#60a5fa", fontWeight:600, textTransform:"uppercase", letterSpacing:".05em" }}>📚 Sources ({sources.length})</span>
        <button onClick={()=>setOpen(o=>!o)} style={{ background:"none", border:"none", color:"#60a5fa", fontSize:12, cursor:"pointer", textDecoration:"underline" }}>{open?"Hide ▲":"Show ▼"}</button>
      </div>
      {open && sources.map((s,i)=>(
        <div key={i} style={{ display:"flex", gap:10, marginBottom:8, paddingBottom:8, borderBottom: i<sources.length-1?"1px solid #1e293b":"none" }}>
          <span style={{ fontSize:16 }}>{s.icon||"📄"}</span>
          <div>
            <div><span style={{ fontSize:12, fontWeight:600, color:"#60a5fa" }}>{s.name}</span>{s.year&&<span style={{ fontSize:10, padding:"2px 7px", borderRadius:4, background:"#1e3a5f", color:"#93c5fd", fontWeight:600, marginLeft:6 }}>{s.year}</span>}</div>
            <div style={{ fontSize:12, color:"#94a3b8", lineHeight:1.5, marginTop:2 }}>{s.detail}</div>
            {s.fact&&<div style={{ fontSize:12, color:"#4ade80", marginTop:3 }}>📊 {s.fact}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

function ModelAnswerBox({ ma }) {
  if (!ma) return null;
  return (
    <div style={{ background:"#1e293b", border:"1px solid #334155", borderRadius:12, padding:16, marginBottom:14 }}>
      {ma.dataBanner&&<div style={{ background:"#0c2a1a", border:"1px solid #166534", borderRadius:8, padding:"8px 12px", marginBottom:10, fontSize:12, color:"#86efac" }}>🔍 {ma.dataBanner}</div>}
      <div style={{ fontSize:11, color:"#64748b", fontWeight:600, textTransform:"uppercase", letterSpacing:".05em", marginBottom:10 }}>Model Answer</div>
      <div style={{ marginBottom:8 }}><div style={{ fontSize:12, fontWeight:600, color:"#94a3b8" }}>Introduction</div><p style={{ fontSize:13, color:"#e2e8f0", lineHeight:1.7, marginTop:3 }}>{ma.intro}</p></div>
      <div style={{ marginBottom:8 }}><div style={{ fontSize:12, fontWeight:600, color:"#94a3b8" }}>Body</div>
        <ul style={{ paddingLeft:18, marginTop:6 }}>{ma.body?.map((pt,i)=><li key={i} style={{ fontSize:13, color:"#e2e8f0", lineHeight:1.8, marginBottom:8 }}>{pt}</li>)}</ul>
      </div>
      <div><div style={{ fontSize:12, fontWeight:600, color:"#94a3b8" }}>Conclusion</div><p style={{ fontSize:13, color:"#e2e8f0", lineHeight:1.7, marginTop:3 }}>{ma.conclusion}</p></div>
      {ma.wayForward&&<div style={{ borderTop:"1px solid #334155", paddingTop:10, marginTop:10 }}><div style={{ fontSize:12, fontWeight:600, color:"#94a3b8" }}>Way Forward</div><p style={{ fontSize:13, color:"#e2e8f0", lineHeight:1.7, marginTop:3 }}>{ma.wayForward}</p></div>}
      <SourcesPanel sources={ma.sources}/>
    </div>
  );
}

function GodModeResult({ result, showExtracted }) {
  if (!result) return null;
  const gc = { Excellent:"#4ade80", Good:"#60a5fa", Average:"#fbbf24", "Needs Work":"#f87171" }[result.grade]||"#e2e8f0";
  return (
    <div style={{ marginTop:16 }}>
      {showExtracted&&result.extractedText&&(
        <div style={{ background:"#1e293b", border:"1px solid #334155", borderRadius:12, padding:16, marginBottom:14 }}>
          <div style={{ fontSize:11, color:"#64748b", fontWeight:600, textTransform:"uppercase", marginBottom:8 }}>📄 Extracted Text</div>
          <p style={{ fontSize:13, color:"#e2e8f0", lineHeight:1.7 }}>{result.extractedText}</p>
        </div>
      )}
      <div style={{ background:"#1e293b", border:"1px solid #334155", borderRadius:12, padding:16, marginBottom:14 }}>
        <div style={{ display:"flex", gap:20, flexWrap:"wrap", alignItems:"center" }}>
          <div>
            <span style={{ fontSize:38, fontWeight:700, color:gc }}>{result.totalScore}</span>
            <span style={{ fontSize:16, color:"#64748b" }}>/{result.totalOutOf||20}</span>
            <div style={{ fontSize:14, fontWeight:600, color:gc, marginTop:2 }}>{result.grade}</div>
          </div>
          <div style={{ display:"flex", gap:20, flexWrap:"wrap" }}>
            {result.scoreBreakdown&&Object.entries(result.scoreBreakdown).map(([k,v])=>(
              <div key={k} style={{ textAlign:"center" }}>
                <div style={{ fontSize:20, fontWeight:600, color:"#e2e8f0" }}>{v.marks}<span style={{ fontSize:12, color:"#64748b" }}>/{v.outOf}</span></div>
                <div style={{ fontSize:11, color:"#64748b", textTransform:"capitalize" }}>{k}</div>
              </div>
            ))}
          </div>
        </div>
        {result.scoreBreakdown&&(
          <div style={{ marginTop:16 }}>
            {Object.entries(result.scoreBreakdown).map(([k,v])=>(
              <div key={k} style={{ marginBottom:10 }}>
                <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, marginBottom:3 }}>
                  <span style={{ color:"#94a3b8", textTransform:"capitalize" }}>{k}</span>
                  <span style={{ color:"#94a3b8" }}>{v.marks}/{v.outOf}</span>
                </div>
                <div style={{ height:6, background:"#0f172a", borderRadius:3, overflow:"hidden" }}>
                  <div style={{ height:"100%", width:`${(v.marks/v.outOf)*100}%`, background:"#4f46e5", borderRadius:3 }}/>
                </div>
                <p style={{ fontSize:12, color:"#94a3b8", lineHeight:1.5, marginTop:3 }}>{v.reasoning}</p>
              </div>
            ))}
          </div>
        )}
      </div>
      {result.factCheck?.length>0&&(
        <div style={{ background:"#1c0a2e", border:"1px solid #6d28d9", borderRadius:8, padding:"12px 16px", marginBottom:14 }}>
          <div style={{ fontSize:11, color:"#a78bfa", fontWeight:600, textTransform:"uppercase", marginBottom:8 }}>🔬 Missing Facts & Data</div>
          {result.factCheck.map((f,i)=><p key={i} style={{ fontSize:13, color:"#ddd6fe", marginBottom:6, lineHeight:1.6 }}>• {f}</p>)}
        </div>
      )}
      {result.annotations?.length>0&&(
        <div style={{ marginBottom:14 }}>
          <div style={{ fontSize:11, color:"#64748b", fontWeight:600, textTransform:"uppercase", marginBottom:8 }}>📝 Examiner Annotations</div>
          {result.annotations.map((a,i)=>{
            const m=TAG_META[a.tag]||TAG_META.improve;
            const bg={strong:"#052e16",weak:"#431407",missing:"#450a0a",improve:"#2e1065"}[a.tag]||"#2e1065";
            const bc={strong:"#4ade80",weak:"#fbbf24",missing:"#f87171",improve:"#a78bfa"}[a.tag]||"#a78bfa";
            return(
              <div key={i} style={{ background:bg, borderLeft:`3px solid ${bc}`, borderRadius:8, padding:"10px 14px", marginBottom:8 }}>
                <div style={{ fontSize:11, fontWeight:700, color:"#94a3b8", textTransform:"uppercase", marginBottom:4 }}>{m.icon} {a.part} · {m.label}</div>
                {a.quote&&<p style={{ fontSize:12, fontStyle:"italic", color:"#94a3b8", margin:"4px 0" }}>"{a.quote}"</p>}
                <p style={{ fontSize:13, color:"#e2e8f0", lineHeight:1.6 }}>{a.comment}</p>
              </div>
            );
          })}
        </div>
      )}
      {result.writingQuality&&(
        <div style={{ background:"#1e293b", border:"1px solid #334155", borderRadius:12, padding:16, marginBottom:14 }}>
          <div style={{ fontSize:11, color:"#64748b", fontWeight:600, textTransform:"uppercase", marginBottom:8 }}>✍️ Writing Quality</div>
          {Object.entries(result.writingQuality).map(([k,v])=>(
            <div key={k} style={{ marginBottom:8 }}><span style={{ fontSize:12, fontWeight:600, color:"#94a3b8", textTransform:"capitalize" }}>{k}: </span><span style={{ fontSize:13, color:"#e2e8f0", lineHeight:1.6 }}>{v}</span></div>
          ))}
        </div>
      )}
      {result.dimensionCoverage&&(
        <div style={{ background:"#1e293b", border:"1px solid #334155", borderRadius:12, padding:16, marginBottom:14 }}>
          <div style={{ fontSize:11, color:"#64748b", fontWeight:600, textTransform:"uppercase", marginBottom:8 }}>🧩 Dimension Coverage</div>
          <div>{Object.entries(result.dimensionCoverage).map(([k,v])=>{
            const c=v==="covered"?"#4ade80":v==="partial"?"#fbbf24":"#f87171";
            const bg=v==="covered"?"#052e16":v==="partial"?"#431407":"#450a0a";
            return<span key={k} style={{ fontSize:12, padding:"4px 12px", borderRadius:6, background:bg, color:c, fontWeight:500, display:"inline-block", margin:3 }}>{k}: {v}</span>;
          })}</div>
        </div>
      )}
      {result.marginNotes?.length>0&&(
        <div style={{ background:"#1c1400", border:"1px solid #854d0e", borderRadius:8, padding:"12px 16px", marginBottom:14 }}>
          <div style={{ fontSize:11, color:"#ca8a04", fontWeight:600, textTransform:"uppercase", marginBottom:8 }}>📌 Margin Notes</div>
          {result.marginNotes.map((n,i)=><p key={i} style={{ fontSize:13, color:"#fef08a", marginBottom:6, lineHeight:1.6 }}>• {n}</p>)}
        </div>
      )}
      {result.rewrittenSnippet&&(
        <div style={{ marginBottom:14 }}>
          <div style={{ fontSize:11, color:"#64748b", fontWeight:600, textTransform:"uppercase", marginBottom:8 }}>✏️ Topper Rewrite</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", borderRadius:10, overflow:"hidden", border:"1px solid #334155" }}>
            <div style={{ padding:12, background:"#450a0a" }}>
              <div style={{ fontSize:11, fontWeight:700, color:"#f87171", marginBottom:6 }}>YOUR VERSION</div>
              <p style={{ fontSize:12, color:"#fca5a5", lineHeight:1.7 }}>{result.rewrittenSnippet.original}</p>
            </div>
            <div style={{ padding:12, background:"#052e16", borderLeft:"1px solid #334155" }}>
              <div style={{ fontSize:11, fontWeight:700, color:"#4ade80", marginBottom:6 }}>TOPPER VERSION</div>
              <p style={{ fontSize:12, color:"#bbf7d0", lineHeight:1.7 }}>{result.rewrittenSnippet.rewritten}</p>
            </div>
          </div>
        </div>
      )}
      {result.improvementRoadmap?.length>0&&(
        <div style={{ background:"#0d1f3c", border:"1px solid #1d4ed8", borderRadius:8, padding:"12px 16px", marginBottom:14 }}>
          <div style={{ fontSize:11, color:"#60a5fa", fontWeight:600, textTransform:"uppercase", marginBottom:8 }}>🚀 Improvement Roadmap</div>
          {result.improvementRoadmap.map((r,i)=>(
            <div key={i} style={{ display:"flex", gap:10, marginBottom:10 }}>
              <span style={{ fontSize:14, fontWeight:700, color:"#818cf8", minWidth:22 }}>{i+1}.</span>
              <p style={{ fontSize:13, color:"#c7d2fe", lineHeight:1.6 }}>{r}</p>
            </div>
          ))}
        </div>
      )}
      {result.handwritingNote&&<p style={{ fontSize:12, color:"#64748b", fontStyle:"italic", marginTop:10 }}>🖊️ {result.handwritingNote}</p>}
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState(0);
  const [exam, setExam] = useState("UPSC");
  const [lang, setLang] = useState("English");
  const [directive, setDirective] = useState("Critically examine");
  const [paper, setPaper] = useState("GS II");
  const [topic, setTopic] = useState("");
  const [loadingStep, setLoadingStep] = useState("");
  const [question, setQuestion] = useState("");
  const [modelAnswer, setModelAnswer] = useState(null);
  const [metadata, setMetadata] = useState(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [manualQ, setManualQ] = useState("");
  const [manualStep, setManualStep] = useState("");
  const [manualModel, setManualModel] = useState(null);
  const [showManualAnswer, setShowManualAnswer] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploadedName, setUploadedName] = useState("");
  const [uploadQuestion, setUploadQuestion] = useState("");
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [timerActive, setTimerActive] = useState(false);
  const [timeLeft, setTimeLeft] = useState(TIMER_TOTAL);
  const [timerDone, setTimerDone] = useState(false);
  const timerRef = useRef(null);
  const [typedAnswer, setTypedAnswer] = useState("");
  const [aiEvalLoading, setAiEvalLoading] = useState(false);
  const [aiEvalResult, setAiEvalResult] = useState(null);
  const [manualTypedAnswer, setManualTypedAnswer] = useState("");
  const [manualAiEval, setManualAiEval] = useState(null);
  const [manualAiLoading, setManualAiLoading] = useState(false);
  const [error, setError] = useState("");
  const loading = !!loadingStep;

  useEffect(()=>{
    if(timerActive&&timeLeft>0){
      timerRef.current=setInterval(()=>{
        setTimeLeft(t=>{if(t<=1){clearInterval(timerRef.current);setTimerDone(true);setTimerActive(false);return 0;}return t-1;});
      },1000);
    }
    return()=>clearInterval(timerRef.current);
  },[timerActive]);

  const fmt=s=>`${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;
  const timerColor=()=>timeLeft>120?"#4ade80":timeLeft>60?"#fbbf24":"#f87171";
  const resetTimer=()=>{clearInterval(timerRef.current);setTimerActive(false);setTimeLeft(TIMER_TOTAL);setTimerDone(false);};
  const applyPreset=p=>{setExam(p.exam);setLang(p.lang);setDirective(p.directive);setPaper(p.paper);setTopic(p.topic);setQuestion("");setModelAnswer(null);setMetadata(null);setShowAnswer(false);setTypedAnswer("");setAiEvalResult(null);resetTimer();setError("");setLoadingStep("");};

  const fetchLiveData=async(q)=>{
    const sd=await tavilySearch(`${q} latest data statistics India UPSC 2024 2025`);
    if(!sd?.results?.length) return null;
    const snippets=sd.results.map(r=>`${r.title}: ${r.content}`).join("\n");
    const prompt=`Based on these search results about "${q}", extract key facts for UPSC answer writing.
Results: ${snippets}
Answer: ${sd.answer}
Return ONLY JSON (no markdown):
{"keyFacts":["fact 1","fact 2","fact 3","fact 4","fact 5"],"sources":[{"name":"Source","year":"2024","detail":"detail","fact":"stat","icon":"📊"}],"dataBanner":"Data from: ..."}`;
    try{const raw=await callGemini(prompt,1024);return safeParseJSON(raw);}catch{return null;}
  };

  const generate=async()=>{
    if(!topic.trim()){setError("Please enter a topic.");return;}
    setError("");setLoadingStep("🔍 Searching latest data…");setShowAnswer(false);setQuestion("");setModelAnswer(null);setMetadata(null);setTypedAnswer("");setAiEvalResult(null);resetTimer();
    try{
      const liveData=await fetchLiveData(topic);
      setLoadingStep("✍️ Generating question & model answer…");
      const dataCtx=liveData?`Use these facts:\n${liveData.keyFacts?.join("\n")}`:"";
      const prompt=`You are a senior UPSC/GPSC mains evaluator. ${langNote(lang)}
${dataCtx}
Generate ONE descriptive mains question and ~200-word model answer with cited data.
Exam: ${exam} Mains | Directive: ${directive} | GS Paper: ${paper} | Topic: ${topic}
Each body point MUST cite a fact with source in brackets.
Return ONLY this JSON:
{"question":"...","intro":"...","body":["pt1 (Source:X)","pt2 (Source:X)","pt3 (Source:X)","pt4 (Source:X)","pt5 (Source:X)"],"conclusion":"...","wayForward":"...","wordCount":200,"directive":"${directive}","paper":"${paper}","timeMinutes":7,"dataBanner":"..."}`;
      const raw=await callGemini(prompt,2048);
      const p=safeParseJSON(raw);
      if(liveData?.sources) p.sources=liveData.sources;
      setQuestion(p.question);setModelAnswer(p);setMetadata({directive:p.directive,paper:p.paper,words:p.wordCount,time:p.timeMinutes});
    }catch(e){setError("Generation failed: "+e.message);}
    setLoadingStep("");
  };

  const generateManualModel=async()=>{
    if(!manualQ.trim()){setError("Please enter a question.");return;}
    setError("");setManualStep("🔍 Fetching data…");setManualModel(null);setShowManualAnswer(false);setManualTypedAnswer("");setManualAiEval(null);
    try{
      const liveData=await fetchLiveData(manualQ);
      setManualStep("✍️ Building model answer…");
      const dataCtx=liveData?`Use these facts:\n${liveData.keyFacts?.join("\n")}`:"";
      const prompt=`You are a senior UPSC/GPSC evaluator. ${langNote(lang)}
${dataCtx}
Generate ~200-word model answer for: "${manualQ}"
Exam: ${exam} Mains | GS Paper: ${paper}
Return ONLY JSON:
{"intro":"...","body":["pt1 (Source:X)","pt2 (Source:X)","pt3 (Source:X)","pt4 (Source:X)","pt5 (Source:X)"],"conclusion":"...","wayForward":"...","wordCount":200,"dataBanner":"..."}`;
      const raw=await callGemini(prompt,2048);
      const p=safeParseJSON(raw);
      if(liveData?.sources) p.sources=liveData.sources;
      setManualModel(p);
    }catch(e){setError("Failed: "+e.message);}
    setManualStep("");
  };

  const godPrompt=(q,ans,model)=>`You are a brutally honest UPSC Senior Examiner. ${langNote(lang)}
Question: ${q}
Model Answer: ${JSON.stringify(model||{})}
Candidate Answer: ${ans}
Return ONLY valid JSON:
{"scoreBreakdown":{"introduction":{"marks":0,"outOf":5,"reasoning":"..."},"body":{"marks":0,"outOf":10,"reasoning":"..."},"conclusion":{"marks":0,"outOf":5,"reasoning":"..."}},"totalScore":0,"totalOutOf":20,"grade":"Excellent|Good|Average|Needs Work","factCheck":["missing data 1","missing stat 2"],"annotations":[{"part":"Introduction|Body|Conclusion","tag":"strong|weak|missing|improve","quote":"...","comment":"..."}],"writingQuality":{"clarity":"...","flow":"...","vocabulary":"...","repetition":"..."},"dimensionCoverage":{"economic":"covered|partial|missing","social":"covered|partial|missing","political":"covered|partial|missing","administrative":"covered|partial|missing","constitutional":"covered|partial|missing"},"marginNotes":["note1","note2","note3"],"rewrittenSnippet":{"original":"...","rewritten":"..."},"improvementRoadmap":["fix1","fix2","fix3"]}`;

  const runGodMode=async(q,model,answer,setter,loaderSetter)=>{
    if(!answer.trim()){setError("Please write your answer first.");return;}
    setError("");loaderSetter(true);
    try{const raw=await callGemini(godPrompt(q,answer,model),3000);setter(safeParseJSON(raw));}
    catch(e){setError("God Mode failed: "+e.message);}
    loaderSetter(false);
  };

  const handleFileUpload=e=>{
    const file=e.target.files[0];if(!file)return;
    const allowed=["application/pdf","image/jpeg","image/png","image/webp"];
    if(!allowed.includes(file.type)){setError("Upload PDF, JPG, PNG, or WEBP only.");return;}
    if(file.size>10*1024*1024){setError("File too large. Max 10MB.");return;}
    setUploadedName(file.name);setUploadResult(null);setError("");
    const r=new FileReader();
    r.onload=ev=>setUploadedFile({data:ev.target.result.split(",")[1],type:file.type});
    r.onerror=()=>setError("Failed to read file.");
    r.readAsDataURL(file);
  };

  const evaluateUpload=async()=>{
    if(!uploadedFile){setError("Upload a file first.");return;}
    if(!uploadQuestion.trim()){setError("Enter the question.");return;}
    setError("");setUploadLoading(true);setUploadResult(null);
    try{
      const prompt=`Extract all handwritten text and evaluate as UPSC Senior Examiner.
Question: ${uploadQuestion} | Exam: ${exam} Mains | GS Paper: ${paper}
${langNote(lang)}
Return ONLY JSON:
{"extractedText":"...","scoreBreakdown":{"introduction":{"marks":0,"outOf":5,"reasoning":"..."},"body":{"marks":0,"outOf":10,"reasoning":"..."},"conclusion":{"marks":0,"outOf":5,"reasoning":"..."}},"totalScore":0,"totalOutOf":20,"grade":"Excellent|Good|Average|Needs Work","factCheck":["..."],"annotations":[{"part":"...","tag":"strong|weak|missing|improve","quote":"...","comment":"..."}],"writingQuality":{"clarity":"...","flow":"...","vocabulary":"...","repetition":"..."},"dimensionCoverage":{"economic":"covered|partial|missing","social":"covered|partial|missing","political":"covered|partial|missing","administrative":"covered|partial|missing","constitutional":"covered|partial|missing"},"marginNotes":["..."],"rewrittenSnippet":{"original":"...","rewritten":"..."},"improvementRoadmap":["..."],"handwritingNote":"..."}`;
      const raw=await callGeminiWithFile(prompt,uploadedFile.data,uploadedFile.type);
      setUploadResult(safeParseJSON(raw));
    }catch(e){setError("Evaluation failed: "+e.message);}
    setUploadLoading(false);
  };

  const S={
    wrap:{maxWidth:740,margin:"0 auto",padding:"24px 16px",fontFamily:"'Noto Sans Gujarati','Noto Sans Devanagari',system-ui,sans-serif",background:"#0f172a",minHeight:"100vh",color:"#e2e8f0"},
    card:{background:"#1e293b",border:"1px solid #334155",borderRadius:12,padding:16,marginBottom:14},
    input:{width:"100%",background:"#0f172a",border:"1px solid #334155",borderRadius:8,color:"#e2e8f0",fontSize:13,padding:"7px 10px",outline:"none",fontFamily:"inherit",boxSizing:"border-box"},
    btn:{display:"block",width:"100%",padding:"10px 0",fontSize:14,fontWeight:500,border:"none",borderRadius:8,cursor:"pointer",fontFamily:"inherit",textAlign:"center"},
    btnSm:{display:"inline-block",width:"auto",padding:"6px 16px",fontSize:12},
  };

  return (
    <div style={S.wrap}>
      <div style={{marginBottom:4}}>
        <span style={{fontSize:20,fontWeight:700,color:"#f1f5f9"}}>UPSC / GPSC Mains Practice</span>
        <span style={{display:"inline-block",padding:"3px 10px",borderRadius:999,background:"linear-gradient(135deg,#7c3aed,#2563eb)",color:"#fff",fontSize:11,fontWeight:700,marginLeft:8}}>⚡ GOD MODE</span>
        <span style={{display:"inline-block",padding:"3px 10px",borderRadius:999,background:"linear-gradient(135deg,#059669,#0891b2)",color:"#fff",fontSize:11,fontWeight:700,marginLeft:6}}>🔍 LIVE DATA</span>
      </div>
      <p style={{fontSize:13,color:"#94a3b8",marginTop:4,marginBottom:20}}>Powered by Google Gemini + Tavily · No Claude token needed</p>

      <div style={{fontSize:11,color:"#64748b",fontWeight:600,textTransform:"uppercase",letterSpacing:".05em",marginBottom:8}}>Quick-launch Presets</div>
      <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:20}}>
        {PRESETS.map((p,i)=><button key={i} onClick={()=>{applyPreset(p);setTab(0);}} style={{fontSize:12,padding:"5px 14px",borderRadius:8,border:"1px solid #334155",background:"#1e293b",color:"#cbd5e1",cursor:"pointer"}}>{p.label}</button>)}
      </div>

      <div style={S.card}>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:10}}>
          {[["Exam",exam,setExam,["UPSC","GPSC"]],["Language",lang,setLang,["English","Hindi","Gujarati"]],["Directive",directive,setDirective,["Discuss","Analyze","Critically examine","Evaluate"]],["GS Paper",paper,setPaper,["GS I","GS II","GS III","GS IV"]]].map(([lbl,val,setter,opts])=>(
            <div key={lbl}><label style={{fontSize:11,color:"#64748b",display:"block",marginBottom:4}}>{lbl}</label>
              <select value={val} onChange={e=>setter(e.target.value)} style={{...S.input}}>{opts.map(o=><option key={o}>{o}</option>)}</select>
            </div>
          ))}
        </div>
      </div>

      <div style={{display:"flex",border:"1px solid #334155",borderRadius:10,overflow:"hidden",marginBottom:16}}>
        {TABS.map((t,i)=><button key={i} onClick={()=>{setTab(i);setError("");}} style={{flex:1,padding:"9px 0",fontSize:12,border:"none",cursor:"pointer",background:tab===i?"#334155":"#1e293b",color:tab===i?"#f1f5f9":"#64748b",fontWeight:tab===i?600:400,fontFamily:"inherit"}}>{t}</button>)}
      </div>

      {error&&<div style={{background:"#450a0a",border:"1px solid #dc2626",borderRadius:8,padding:"10px 14px",color:"#fca5a5",fontSize:13,marginBottom:12}}>{error}</div>}

      {tab===0&&<div>
        <div style={{marginBottom:14}}><label style={{fontSize:11,color:"#64748b",display:"block",marginBottom:4}}>Topic / Subtopic</label>
          <input type="text" value={topic} onChange={e=>setTopic(e.target.value)} placeholder="e.g. Indian Economy — Inflation Targeting" style={{...S.input,marginTop:4}}/>
        </div>
        {loadingStep&&<div style={{fontSize:12,color:"#94a3b8",padding:"8px 12px",background:"#1e293b",borderRadius:8,marginBottom:10,borderLeft:"3px solid #6366f1"}}>{loadingStep}</div>}
        <button style={{...S.btn,background:"#4f46e5",color:"#fff",marginBottom:16,opacity:loading?0.5:1,cursor:loading?"not-allowed":"pointer"}} onClick={generate} disabled={loading}>{loading?"Please wait…":"🔍 Search Data & Generate Question"}</button>
        {question&&<>
          <div style={S.card}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:12}}>
              <div style={{flex:1}}>
                <div style={{fontSize:11,color:"#64748b",fontWeight:600,textTransform:"uppercase"}}>Question</div>
                <p style={{fontSize:15,fontWeight:500,lineHeight:1.6,color:"#f1f5f9",marginTop:6}}>{question}</p>
                {metadata&&<div style={{display:"flex",flexWrap:"wrap",gap:6,marginTop:10}}>
                  {[metadata.paper,metadata.directive,`~${metadata.words} words`,`${metadata.time} min`].map((t,i)=><span key={i} style={{fontSize:11,padding:"3px 10px",background:"#1e293b",border:"1px solid #334155",borderRadius:6,color:"#94a3b8"}}>{t}</span>)}
                </div>}
              </div>
              <div style={{textAlign:"center",minWidth:80}}>
                <div style={{fontSize:30,fontWeight:600,color:timerColor(),fontVariantNumeric:"tabular-nums"}}>{fmt(timeLeft)}</div>
                <div style={{display:"flex",gap:6,justifyContent:"center",marginTop:6}}>
                  {!timerActive&&!timerDone&&<button onClick={()=>setTimerActive(true)} style={{...S.btn,...S.btnSm,background:"#1e293b",border:"1px solid #334155",color:"#e2e8f0"}}>▶</button>}
                  {timerActive&&<button onClick={()=>{clearInterval(timerRef.current);setTimerActive(false);}} style={{...S.btn,...S.btnSm,background:"#1e293b",border:"1px solid #334155",color:"#e2e8f0"}}>⏸</button>}
                  {timeLeft<TIMER_TOTAL&&<button onClick={resetTimer} style={{...S.btn,...S.btnSm,background:"#1e293b",border:"1px solid #334155",color:"#e2e8f0"}}>↺</button>}
                </div>
                {timerDone&&<div style={{fontSize:11,color:"#f87171",marginTop:4}}>Time up!</div>}
              </div>
            </div>
          </div>
          <div style={{marginBottom:14}}>
            <label style={{fontSize:11,color:"#64748b",display:"block",marginBottom:6}}>✍️ Write your answer — then God Mode evaluate</label>
            <textarea value={typedAnswer} onChange={e=>setTypedAnswer(e.target.value)} rows={8} placeholder="Write your full answer here…" style={{...S.input,resize:"vertical",lineHeight:1.7,marginTop:6}}/>
            <button onClick={()=>runGodMode(question,modelAnswer,typedAnswer,setAiEvalResult,setAiEvalLoading)} disabled={aiEvalLoading} style={{...S.btn,...S.btnSm,background:"linear-gradient(135deg,#7c3aed,#2563eb)",color:"#fff",border:"none",marginTop:8,opacity:aiEvalLoading?0.5:1,cursor:aiEvalLoading?"not-allowed":"pointer"}}>
              {aiEvalLoading?"⚡ Evaluating…":"⚡ God Mode — Evaluate My Answer"}
            </button>
          </div>
          {aiEvalResult&&<GodModeResult result={aiEvalResult} showExtracted={false}/>}
          <button onClick={()=>setShowAnswer(a=>!a)} style={{...S.btn,background:"#1e293b",border:"1px solid #334155",color:"#cbd5e1",marginBottom:14}}>{showAnswer?"🙈 Hide Model Answer":"👁 Reveal Model Answer + Sources"}</button>
          {showAnswer&&<ModelAnswerBox ma={modelAnswer}/>}
        </>}
      </div>}

      {tab===1&&<div>
        <div style={{marginBottom:14}}><label style={{fontSize:11,color:"#64748b",display:"block",marginBottom:4}}>Enter your question</label>
          <textarea value={manualQ} onChange={e=>setManualQ(e.target.value)} rows={3} placeholder="Paste or type any UPSC/GPSC mains question…" style={{...S.input,resize:"vertical",lineHeight:1.7,marginTop:4}}/>
        </div>
        {manualStep&&<div style={{fontSize:12,color:"#94a3b8",padding:"8px 12px",background:"#1e293b",borderRadius:8,marginBottom:10,borderLeft:"3px solid #6366f1"}}>{manualStep}</div>}
        <button onClick={generateManualModel} disabled={!!manualStep} style={{...S.btn,...S.btnSm,background:"#4f46e5",color:"#fff",border:"none",marginBottom:16,opacity:manualStep?0.5:1,cursor:manualStep?"not-allowed":"pointer"}}>{manualStep?"Please wait…":"🔍 Search Data & Generate Model Answer"}</button>
        <div style={{marginBottom:14}}>
          <label style={{fontSize:11,color:"#64748b",display:"block",marginBottom:4}}>✍️ Write your answer</label>
          <textarea value={manualTypedAnswer} onChange={e=>setManualTypedAnswer(e.target.value)} rows={8} placeholder="Write your full answer here…" style={{...S.input,resize:"vertical",lineHeight:1.7,marginTop:4}}/>
          <button onClick={()=>runGodMode(manualQ,manualModel,manualTypedAnswer,setManualAiEval,setManualAiLoading)} disabled={manualAiLoading} style={{...S.btn,...S.btnSm,background:"linear-gradient(135deg,#7c3aed,#2563eb)",color:"#fff",border:"none",marginTop:8,opacity:manualAiLoading?0.5:1,cursor:manualAiLoading?"not-allowed":"pointer"}}>
            {manualAiLoading?"⚡ Evaluating…":"⚡ God Mode — Evaluate My Answer"}
          </button>
        </div>
        {manualAiEval&&<GodModeResult result={manualAiEval} showExtracted={false}/>}
        {manualModel&&<>
          <button onClick={()=>setShowManualAnswer(a=>!a)} style={{...S.btn,background:"#1e293b",border:"1px solid #334155",color:"#cbd5e1",marginBottom:14}}>{showManualAnswer?"🙈 Hide Model Answer":"👁 Reveal Model Answer + Sources"}</button>
          {showManualAnswer&&<ModelAnswerBox ma={manualModel}/>}
        </>}
      </div>}

      {tab===2&&<div>
        <div style={{marginBottom:14}}><label style={{fontSize:11,color:"#64748b",display:"block",marginBottom:4}}>Question this answer responds to</label>
          <textarea value={uploadQuestion} onChange={e=>setUploadQuestion(e.target.value)} rows={2} placeholder="Enter the question for this handwritten answer sheet…" style={{...S.input,resize:"vertical",lineHeight:1.7,marginTop:4}}/>
        </div>
        <div style={{border:"2px dashed #334155",borderRadius:12,padding:32,textAlign:"center",background:"#1e293b",marginBottom:14}}>
          <div style={{fontSize:36,marginBottom:8}}>📄</div>
          <p style={{fontSize:13,color:"#94a3b8",marginBottom:6}}>Upload your handwritten answer sheet</p>
          <p style={{fontSize:11,color:"#64748b",marginBottom:16}}>PDF, JPG, PNG, WEBP · Max 10MB</p>
          <label style={{display:"inline-block",padding:"9px 24px",border:"1px solid #334155",borderRadius:8,cursor:"pointer",fontSize:13,color:"#e2e8f0",background:"#0f172a",fontWeight:500}}>📎 Choose File<input type="file" accept="application/pdf,image/*" onChange={handleFileUpload} style={{display:"none"}}/></label>
          {uploadedName&&<p style={{fontSize:12,color:"#4ade80",marginTop:12}}>✅ {uploadedName} ready</p>}
        </div>
        <button onClick={evaluateUpload} disabled={uploadLoading||!uploadedFile} style={{...S.btn,background:"linear-gradient(135deg,#7c3aed,#2563eb)",color:"#fff",border:"none",marginBottom:16,opacity:(uploadLoading||!uploadedFile)?0.5:1,cursor:(uploadLoading||!uploadedFile)?"not-allowed":"pointer"}}>
          {uploadLoading?"⚡ Reading & evaluating…":"⚡ God Mode — Evaluate Handwritten Copy"}
        </button>
        {uploadResult&&<GodModeResult result={uploadResult} showExtracted={true}/>}
      </div>}
    </div>
  );
}