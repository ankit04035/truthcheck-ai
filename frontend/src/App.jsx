import { useEffect, useState } from 'react'
import {
  clearHistory,
  deleteHistory,
  formatApiError,
  getHistory,
  getModelInfo,
  predictNews,
  saveHistory,
} from './services/api'

const samples = {
  real: { title: 'Community group reviews proposed transit changes', text: 'A community group is reviewing proposed transit changes, asking residents to attend a forum and submit comments before the deadline. The proposal and meeting schedule are published on the city website.' },
  fake: { title: 'Share this before the internet disappears tonight', text: 'Experts warn that the entire internet will vanish at midnight unless everyone shares this message with ten friends immediately. The shocking warning comes from an unnamed source and provides no official evidence.' },
  uncertain: { title: 'Anonymous post reveals an unbelievable government plan', text: 'An anonymous post says a surprising government plan will change daily life tomorrow. The post is spreading quickly, but it does not name a source or link to an official document.' },
}

function App() {
  const [page, setPage] = useState('home')
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [history, setHistory] = useState([])
  const [modelInfo, setModelInfo] = useState(null)
  const [modelInfoError, setModelInfoError] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    getModelInfo()
      .then(({ data }) => setModelInfo(data))
      .catch((requestError) =>
        setModelInfoError(formatApiError(requestError, 'Could not load model metadata')),
      )
  }, [])

  useEffect(() => {
    if (page === 'history') {
      getHistory()
        .then(({ data }) => setHistory(data))
        .catch((requestError) =>
          setError(formatApiError(requestError, 'Could not load saved history')),
        )
    }
  }, [page])

  const navigate = (next) => { setPage(next); setMenuOpen(false); setError(''); setNotice('') }
  const useSample = (kind) => { setTitle(samples[kind].title); setText(samples[kind].text); setResult(null); setError(''); setNotice(''); setPage('detect') }
  const analyze = async (event) => {
    event.preventDefault(); setError(''); setNotice(''); setResult(null)
    if (text.trim().length < 20) { setError('Please enter a longer article so the model has enough information to analyze.'); return }
    setLoading(true)
    try { const response = await predictNews({ title, text }); setResult(response.data) }
    catch (requestError) { setError(formatApiError(requestError, 'Could not analyze article')) }
    finally { setLoading(false) }
  }
  const saveResult = async () => {
    if (!result) return
    setError('')
    setNotice('')
    try { await saveHistory({ title: title || 'Untitled analysis', result }); setNotice('Saved to local history.') }
    catch (requestError) { setError(formatApiError(requestError, 'Could not save result')) }
  }
  const removeHistoryItem = async (id) => {
    setError('')
    try { await deleteHistory(id); setHistory((items) => items.filter((item) => item.id !== id)) }
    catch (requestError) { setError(formatApiError(requestError, 'Could not delete history item')) }
  }
  const clearAllHistory = async () => {
    setError('')
    try { await clearHistory(); setHistory([]) }
    catch (requestError) { setError(formatApiError(requestError, 'Could not clear history')) }
  }
  const copyResult = () => { if (result) navigator.clipboard?.writeText(`${result.display_status} | Model confidence: ${Math.round(result.confidence * 100)}% | ${title}`) }

  return <div className="app-shell">
    <header className="nav-shell"><div className="container-wide flex h-[76px] items-center justify-between gap-6">
      <button className="flex items-center gap-3" onClick={() => navigate('home')}><span className="logo-mark">TC</span><span className="font-black tracking-tight">TruthCheck <span className="text-[#7b9d25]">AI</span></span></button>
      <button className="btn btn-light md:hidden" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">☰</button>
      <nav className={`${menuOpen ? 'flex' : 'hidden'} absolute left-0 right-0 top-[76px] flex-col gap-1 border-b border-[#dce7dc] bg-[#f5f7f2] p-4 md:static md:flex md:flex-row md:border-0 md:bg-transparent md:p-0`}>
        {['home', 'detect', 'history', 'performance', 'about'].map(item => <button key={item} onClick={() => navigate(item)} className={`rounded-md px-3 py-2 text-sm font-bold capitalize ${page === item ? 'bg-[#e7f3bd] text-[#315138]' : 'text-[#63736b] hover:text-[#163d31]'}`}>{item === 'detect' ? 'Detect News' : item === 'performance' ? 'Model Performance' : item}</button>)}
        <button className="btn btn-dark ml-2 !px-4 !py-2 text-sm" onClick={() => navigate('detect')}>Analyze news <span>↗</span></button>
      </nav>
    </div></header>

    <main className="container-wide py-14 md:py-20">
      {page === 'home' && <Home navigate={navigate} useSample={useSample} />}
      {page === 'detect' && <Detect title={title} setTitle={setTitle} text={text} setText={setText} result={result} loading={loading} error={error} notice={notice} analyze={analyze} useSample={useSample} saveResult={saveResult} copyResult={copyResult} setResult={setResult} setError={setError} setNotice={setNotice} />}
      {page === 'history' && <History items={history} error={error} remove={removeHistoryItem} clear={clearAllHistory} open={item => { setTitle(item.title); setResult(item); setError(''); setNotice(''); setPage('detect') }} />}
      {page === 'performance' && <Performance modelInfo={modelInfo} error={modelInfoError} />}
      {page === 'about' && <About modelInfo={modelInfo} />}
    </main>
    <footer className="container-wide border-t border-[#dce7dc] py-8 text-sm text-muted"><div className="flex flex-wrap justify-between gap-3"><span>TruthCheck AI · a learning project</span><span>Prediction ≠ Fact · Always verify important claims.</span></div></footer>
  </div>
}

function Home({ navigate, useSample }) { return <>
  <section className="grid items-end gap-12 pb-20 md:grid-cols-[1.2fr_.8fr]">
    <div><div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#cdddb0] bg-[#edf7c8] px-3 py-1 text-xs font-bold uppercase tracking-[.14em] text-[#496533]">● probabilistic text analysis</div><h1 className="display hero-title">Detect misleading news <em className="text-[#7b9d25]">with AI.</em></h1><p className="mt-8 max-w-xl text-lg leading-8 text-muted">Analyze news content using machine learning and understand the signals behind the prediction. Built for curiosity, not certainty.</p><div className="mt-8 flex flex-wrap gap-4"><button className="btn btn-primary" onClick={() => navigate('detect')}>Analyze news ↗</button><button className="btn btn-light" onClick={() => navigate('about')}>Learn how it works</button></div></div>
    <div className="relative min-h-[300px] overflow-hidden rounded-[26px] bg-[#163d31] p-7 text-[#f3f8e7] shadow-[10px_10px_0_#b8cfaa]"><div className="absolute -right-12 -top-12 h-48 w-48 rounded-full border-[28px] border-[#ddf36b]/80" /><div className="relative flex h-full flex-col justify-between"><div className="flex justify-between text-xs uppercase tracking-[.16em] text-[#b8cfaa]"><span>Live signal</span><span>01 / 03</span></div><div><div className="mb-4 text-6xl">⌁</div><p className="display text-3xl">Read the pattern,<br /><i>question the claim.</i></p></div><div className="mt-8 border-t border-[#527563] pt-4 text-sm text-[#c5d8be]">TF-IDF · model comparison</div></div></div>
  </section>
  <section className="grid gap-4 md:grid-cols-4">{[['✦', 'Machine learning', 'A lightweight model trained on labeled text.'], ['◒', 'Confidence, clearly', 'See how strongly the model leans.'], ['⌁', 'Signals, not proof', 'Explore words that shaped the result.'], ['▣', 'Local by default', 'Your history stays in a local SQLite file.']].map(([icon, heading, copy]) => <div className="card feature-card" key={heading}><div className="feature-icon">{icon}</div><h3 className="mt-6 font-black">{heading}</h3><p className="mt-2 text-sm leading-6 text-muted">{copy}</p></div>)}</section>
  <section className="mt-20 grid gap-8 border-t border-[#dce7dc] pt-10 md:grid-cols-[.7fr_1.3fr]"><div><p className="text-xs font-black uppercase tracking-[.16em] text-[#7b9d25]">Try the workflow</p><h2 className="display mt-3 text-4xl">Start with a sample.</h2></div><div><p className="text-muted">These short examples are included to demonstrate the interface. They are not a substitute for a real, representative training dataset.</p><div className="mt-5 flex flex-wrap gap-3"><button className="btn btn-light" onClick={() => useSample('real')}>Try sample: Real</button><button className="btn btn-light" onClick={() => useSample('fake')}>Try sample: Fake</button><button className="btn btn-light" onClick={() => useSample('uncertain')}>Try sample: Uncertain</button></div></div></section>
</> }

function Detect({ title, setTitle, text, setText, result, loading, error, notice, analyze, useSample, saveResult, copyResult, setResult, setError, setNotice }) { return <section className="mx-auto max-w-5xl"><div className="mb-10"><p className="text-xs font-black uppercase tracking-[.16em] text-[#7b9d25]">Detection desk</p><h1 className="display mt-3 text-5xl md:text-6xl">What are you reading?</h1><p className="mt-4 max-w-2xl text-muted">Paste an article or a meaningful excerpt. The model estimates resemblance to patterns in its training data; it does not independently verify facts.</p></div><div className="grid gap-8 lg:grid-cols-[1fr_.8fr]">
  <form className="card p-6 md:p-8" onSubmit={analyze} aria-busy={loading}><label className="text-sm font-bold" htmlFor="article-title">Article title <span className="font-normal text-muted">(optional)</span></label><input id="article-title" className="input-field mt-2" value={title} onChange={e => setTitle(e.target.value)} placeholder="Give the article a title" maxLength="300" /><label className="mt-6 block text-sm font-bold" htmlFor="article-text">News content</label><textarea id="article-text" className="input-field mt-2 min-h-[280px] resize-y" value={text} onChange={e => setText(e.target.value)} placeholder="Paste the news article here..." maxLength="20000" /><div className="mt-2 flex justify-between text-xs text-muted"><span>{text.trim().split(/\s+/).filter(Boolean).length} words</span><span>{text.length.toLocaleString()} / 20,000 characters</span></div><div className="mt-6 flex flex-wrap justify-between gap-3"><button type="button" className="btn btn-light" onClick={() => { setTitle(''); setText(''); setResult(null); setError(''); setNotice('') }}>Clear</button><button className="btn btn-primary" disabled={loading} aria-label={loading ? 'Analyzing article' : 'Analyze article'}>{loading ? 'Analyzing… please wait' : 'Analyze article ↗'}</button></div>{error && <div className="status-strip status-fake mt-5 text-sm" role="alert">{error}</div>}</form>
  <aside className="space-y-4"><div className="card p-6"><p className="text-xs font-black uppercase tracking-[.16em] text-[#7b9d25]">Demo texts</p><h2 className="mt-2 text-xl font-black">Need a starting point?</h2><div className="mt-4 grid gap-2"><button className="btn btn-light justify-start" onClick={() => useSample('real')}>↗ Try sample: Real</button><button className="btn btn-light justify-start" onClick={() => useSample('fake')}>↗ Try sample: Fake</button><button className="btn btn-light justify-start" onClick={() => useSample('uncertain')}>↗ Try sample: Uncertain</button></div></div><div className="status-strip"><strong className="block">Prediction ≠ Fact</strong><span className="mt-1 block text-sm leading-6">Confidence is a model output, not a probability that a claim is objectively true or false.</span></div><div className="card p-6"><p className="text-sm font-black">URL analysis</p><p className="mt-2 text-sm text-muted">Coming soon. Version 1 keeps analysis local and text-based.</p></div></aside>
  </div>{result && <Result result={result} notice={notice} saveResult={saveResult} copyResult={copyResult} again={() => { setResult(null); setNotice('') }} />}</section> }

function Result({ result, notice, saveResult, copyResult, again }) { const tone = result.display_status.includes('REAL') ? 'real' : result.display_status.includes('FAKE') ? 'fake' : 'uncertain'; const signals = result.important_signals || result.signals || []; return <section className="card reveal mt-10 overflow-hidden"><div className={`status-${tone} flex flex-wrap items-center justify-between gap-6 p-7`}><div className="flex items-center gap-6"><div className={`result-orb ${tone}`}>{result.display_status.replace('LIKELY ', '')}</div><div><p className="text-xs font-black uppercase tracking-[.16em]">Model prediction</p><h2 className="display mt-2 text-4xl">{result.display_status}</h2><p className="mt-2 text-sm">Model confidence: <strong>{Math.round(result.confidence * 100)}%</strong></p></div></div><div className="text-right text-sm text-muted"><div>{result.word_count} words</div><div>{new Date(result.timestamp).toLocaleString()}</div></div></div><div className="grid gap-8 p-7 md:grid-cols-[1fr_.8fr]"><div><h3 className="text-lg font-black">Important Model Signals</h3><p className="mt-2 text-sm leading-6 text-muted">These terms are patterns that influenced the model prediction. They are not proof that a news article is true or false.</p><div className="mt-4">{signals.length ? signals.map(signal => <span className="signal" key={signal}>{signal}</span>) : <span className="text-sm text-muted">No strong individual signals surfaced.</span>}</div><div className="mt-7 status-strip"><strong className="block">Next step: verify independently.</strong><span className="mt-1 block text-sm">Check the original source, compare multiple reliable outlets, and look for supporting evidence.</span></div></div><div className="rounded-xl bg-[#f5f7f2] p-5"><h3 className="font-black">Analysis details</h3><dl className="mt-4 space-y-3 text-sm"><div className="flex justify-between gap-3"><dt className="text-muted">Model</dt><dd className="font-bold text-right">{result.model}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted">Word count</dt><dd className="font-bold">{result.word_count}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted">Text length</dt><dd className="font-bold">{(result.character_count ?? 0).toLocaleString()} chars</dd></div><div className="flex justify-between gap-3"><dt className="text-muted">Analysis time</dt><dd className="font-bold text-right">{new Date(result.timestamp).toLocaleString()}</dd></div></dl></div></div><div className="border-t border-[#dce7dc] p-7"><div className="flex flex-wrap gap-3"><button className="btn btn-primary" onClick={again}>Analyze another</button><button className="btn btn-light" onClick={saveResult}>Save result</button><button className="btn btn-light" onClick={copyResult}>Copy result</button></div>{notice && <div className="status-strip status-real mt-4 text-sm" role="status">{notice}</div>}</div></section> }

function History({ items, error, remove, clear, open }) { return <section className="mx-auto max-w-5xl"><div className="flex flex-wrap items-end justify-between gap-5"><div><p className="text-xs font-black uppercase tracking-[.16em] text-[#7b9d25]">Local archive</p><h1 className="display mt-3 text-5xl">Your history.</h1><p className="mt-4 text-muted">Saved analyses live in the backend's SQLite database.</p></div>{items.length > 0 && <button className="btn btn-light" onClick={clear}>Clear all</button>}</div>{error && <div className="status-strip status-fake mt-5 text-sm" role="alert">{error}</div>}{!items.length ? <div className="card mt-10 p-12 text-center"><div className="text-5xl">⌂</div><h2 className="mt-5 text-xl font-black">Nothing saved yet</h2><p className="mx-auto mt-2 max-w-sm text-sm text-muted">Analyze an article and choose Save result to see it here.</p></div> : <div className="mt-10 grid gap-3">{items.map(item => <article className="card flex flex-wrap items-center justify-between gap-4 p-5" key={item.id}><div><div className="flex items-center gap-3"><span className={`rounded-full px-2 py-1 text-xs font-black ${item.prediction === 'REAL' ? 'bg-[#e2f5e8] text-[#28754d]' : 'bg-[#fff0ed] text-[#b95043]'}`}>{item.display_status || item.prediction}</span><span className="text-xs text-muted">{Math.round(item.confidence * 100)}% confidence</span></div><h2 className="mt-3 font-black">{item.title}</h2><p className="mt-1 text-xs text-muted">{item.word_count} words · {new Date(item.timestamp).toLocaleString()}</p></div><div className="flex gap-2"><button className="btn btn-light !px-3 !py-2 text-sm" onClick={() => open(item)}>Open</button><button className="btn btn-light !px-3 !py-2 text-sm" onClick={() => remove(item.id)}>Delete</button></div></article>)}</div>}</section> }

function Performance({ modelInfo, error }) { if (!modelInfo) return <section className="card mx-auto max-w-5xl p-10"><h1 className="display text-4xl">Model Performance</h1><p className="mt-3 text-muted">{error || 'Loading model metadata…'}</p></section>; return <section className="mx-auto max-w-5xl"><p className="text-xs font-black uppercase tracking-[.16em] text-[#7b9d25]">Evaluation lab</p><h1 className="display mt-3 text-5xl md:text-6xl">Model performance.</h1><p className="mt-4 max-w-2xl text-muted">These metrics describe performance on the evaluation dataset and do not guarantee performance on future or unseen news.</p><div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[['Accuracy', modelInfo.accuracy], ['Precision', modelInfo.precision], ['Recall', modelInfo.recall], ['F1 score', modelInfo.f1_score]].map(([label, value]) => <div className="card p-5" key={label}><p className="text-sm text-muted">{label}</p><p className="display mt-2 text-4xl">{(value * 100).toFixed(1)}%</p></div>)}</div><div className="mt-8 grid gap-8 md:grid-cols-[1fr_.8fr]"><div className="card p-7"><h2 className="text-xl font-black">Selected model</h2><p className="mt-3 text-2xl font-bold">{modelInfo.model_name}</p><dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-muted">Dataset size</dt><dd className="font-bold">{modelInfo.dataset_size}</dd></div><div><dt className="text-muted">Training size</dt><dd className="font-bold">{modelInfo.training_size}</dd></div><div><dt className="text-muted">Test size</dt><dd className="font-bold">{modelInfo.testing_size}</dd></div><div><dt className="text-muted">Dataset</dt><dd className="font-bold">{modelInfo.dataset}</dd></div></dl><h3 className="mt-7 font-black">Class distribution</h3><p className="mt-2 text-sm text-muted">Fake: {modelInfo.class_distribution?.['0'] ?? 0} · Real: {modelInfo.class_distribution?.['1'] ?? 0}</p></div><div className="card p-7"><h2 className="text-xl font-black">Confusion matrix</h2><p className="mt-2 text-sm text-muted">Rows are actual classes; columns are predicted classes. Order: Fake, Real.</p><div className="mt-5 grid grid-cols-2 gap-2 text-center text-sm">{(modelInfo.confusion_matrix || [[0, 0], [0, 0]]).flat().map((value, index) => <div className="rounded-lg bg-[#edf7c8] p-5" key={`${index}-${value}`}><span className="display text-3xl">{value}</span><span className="mt-1 block text-xs text-muted">{index === 0 ? 'fake → fake' : index === 1 ? 'fake → real' : index === 2 ? 'real → fake' : 'real → real'}</span></div>)}</div></div></div></section> }

function About({ modelInfo }) { return <section className="mx-auto max-w-5xl"><p className="text-xs font-black uppercase tracking-[.16em] text-[#7b9d25]">The little lab notes</p><h1 className="display mt-3 max-w-3xl text-5xl md:text-7xl">A transparent first step into ML.</h1><div className="mt-12 grid gap-10 md:grid-cols-[1fr_1fr]"><div><h2 className="text-2xl font-black">What is fake-news detection?</h2><p className="mt-4 leading-7 text-muted">This system learns language patterns from labeled examples. It estimates whether new text resembles those examples; it does not independently verify the claims inside an article.</p><h2 className="mt-10 text-2xl font-black">How it works</h2><div className="mt-5 space-y-3">{['News input', 'Preprocessing', 'TF-IDF features', 'ML model', 'Prediction + confidence', 'Explanation signals'].map((step, index) => <div className="flex items-center gap-3" key={step}><span className="grid h-8 w-8 place-items-center rounded-full bg-[#ddf36b] text-sm font-black">{index + 1}</span><span className="font-bold">{step}</span></div>)}</div></div><div className="card p-7"><h2 className="text-2xl font-black">The vocabulary behind it</h2><p className="mt-4 leading-7 text-muted"><strong>TF-IDF</strong> turns words and short phrases into numbers, giving more weight to distinctive terms. <strong>Logistic Regression</strong> combines those learned feature weights to estimate class probabilities. Model confidence is a score from the classifier, not certainty about the world.</p>{modelInfo?.dataset_size && <p className="mt-5 border-t border-[#dce7dc] pt-4 text-sm text-muted">Current model: {modelInfo.model_name}, trained on {modelInfo.dataset_size} examples.</p>}</div></div><div className="mt-12 border-t border-[#dce7dc] pt-10"><h2 className="text-2xl font-black">Why can ML make mistakes?</h2><div className="mt-5 grid gap-3 text-sm leading-6 text-muted md:grid-cols-2"><p>• Labels and training data may be incomplete or biased.</p><p>• New topics and writing styles may differ from training examples.</p><p>• Confidence is not certainty and the model does not check facts.</p><p>• Important claims still need independent source checking.</p></div></div><div className="mt-12 rounded-2xl bg-[#163d31] p-8 text-[#f3f8e7]"><h2 className="text-2xl font-black">Fact-checking tips</h2><p className="mt-4 leading-7 text-[#c5d8be]">Check the original source, compare multiple reliable outlets, check the publication date, look for supporting evidence, and be cautious with sensational headlines.</p></div></section> }

export default App
