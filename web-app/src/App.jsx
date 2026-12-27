import { useEffect, useRef, useState } from 'react'
import { kinds } from './kinds.js'
import { outlineOf } from './outline.js'
import { samples } from './samples.js'
import './App.css'

// in production flask serves this page too, so the url can stay relative
const API_BASE = import.meta.env.VITE_API_URL || (
  import.meta.env.MODE === 'production' ? '' : 'http://localhost:5001'
)

// under this the model is guessing, so the page says so
const SURE = 0.6

const nameOf = (guess) => kinds[guess.class]?.[0] ?? guess.class
const percent = (n) => (n > 0.99 ? 'Over 99%' : `${Math.round(n * 100)}%`)

// shrinks the photo before it's sent. drawing it also turns sideways phone photos the right way up
async function readPhoto(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return { src: canvas.toDataURL('image/jpeg', 0.92), alt: 'your photo', shape: outlineOf(canvas) }
  } finally {
    URL.revokeObjectURL(url)
  }
}

// a line around the thing, then a gloss that slides over it. solid when the model is sure, dashed when it isn't
function Trace({ shape, mood }) {
  const { path, width = 100, height = 100 } = shape
  return (
    <svg className={`trace ${mood}`} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <clipPath id="thing"><path d={path} /></clipPath>
      <linearGradient id="gloss">
        <stop offset="0" stopColor="var(--pink)" stopOpacity="0" />
        <stop offset="0.45" stopColor="var(--pink)" />
        <stop offset="0.55" stopColor="var(--cream)" />
        <stop offset="0.65" stopColor="var(--pink)" />
        <stop offset="1" stopColor="var(--pink)" stopOpacity="0" />
      </linearGradient>
      <path className="tint" d={path} />
      <g clipPath="url(#thing)">
        <g transform="rotate(20 50 50)">
          <rect className="gloss" x="-60" y="-50" width="60" height="200" fill="url(#gloss)" />
        </g>
      </g>
      <path className="line" d={path} pathLength="100" />
    </svg>
  )
}

function Answer({ guesses }) {
  const [first, second] = guesses
  const sure = first.confidence >= SURE
  const close = second && second.confidence >= 0.1

  return (
    <>
      <h2>{nameOf(first)}{!sure && '?'}</h2>
      <p className="sure">
        {percent(first.confidence)} {sure ? 'sure' : nameOf(first).toLowerCase()}
        {close && `, ${percent(second.confidence)} ${nameOf(second).toLowerCase()}`}
      </p>
      <p>
        {sure
          ? kinds[first.class]?.[1]
          : 'That is a guess. A closer photo on a plain background might help.'}
      </p>
    </>
  )
}

function App() {
  const [photo, setPhoto] = useState(samples[1])
  const [status, setStatus] = useState('done') // done, looking, slow, failed, unreadable
  const [dragging, setDragging] = useState(false)
  const input = useRef(null)
  const latest = useRef(0) // so an old answer never lands on a newer photo

  useEffect(() => {
    if (status !== 'looking') return
    const timer = setTimeout(() => setStatus('slow'), 6000)
    return () => clearTimeout(timer)
  }, [status])

  const show = (sample) => {
    latest.current++
    setPhoto(sample)
    setStatus('done')
  }

  const sort = async (mine) => {
    const turn = ++latest.current
    setPhoto(mine)
    setStatus('looking')
    try {
      const res = await fetch(`${API_BASE}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: mine.src }),
      })
      if (!res.ok) throw new Error(`predict said ${res.status}`)
      const data = await res.json()
      if (turn !== latest.current) return
      setPhoto({ ...mine, guesses: data.all_predictions })
      setStatus('done')
    } catch (err) {
      console.error(err)
      if (turn === latest.current) setStatus('failed')
    }
  }

  const take = async (file) => {
    if (!file) return
    try {
      await sort(await readPhoto(file))
    } catch {
      latest.current++
      setStatus('unreadable')
    }
  }

  const looking = status === 'looking' || status === 'slow'
  const settled = status === 'done' && photo.guesses[0].confidence >= SURE
  const mood = looking ? 'looking' : settled ? 'sure' : 'guessing'

  const own = !samples.includes(photo)

  return (
    <div
      className={dragging ? 'page dragging' : 'page'}
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false) }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); take(e.dataTransfer.files[0]) }}
    >
      <header>
        <h1>Gather</h1>
        <p>Find out which bin it goes in</p>
      </header>

      <main>
        <div className="table">
          {own ? (
            <div className="thing own">
              <img src={photo.src} alt={photo.alt} />
              <Trace key={mood} shape={photo.shape} mood={mood} />
            </div>
          ) : (
            <ul aria-label="Things to try">
              {samples.map((sample) => (
                <li key={sample.src}>
                  <button
                    type="button"
                    className="thing"
                    aria-pressed={photo === sample}
                    onClick={() => show(sample)}
                  >
                    <img src={sample.src} alt={sample.alt} width="520" height="520" />
                    {photo === sample && <Trace shape={{ path: sample.outline }} mood={mood} />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="answer" role="status">
          {status === 'done' && <Answer guesses={photo.guesses} />}
          {looking && <h2>Looking</h2>}
          {status === 'slow' && (
            <p>The server naps when nobody is around. Waking it up can take a minute.</p>
          )}
          {status === 'failed' && (
            <>
              <h2>No answer</h2>
              <p>The model could not be reached. Give it a minute and try again.</p>
            </>
          )}
          {status === 'unreadable' && (
            <>
              <h2>Can't open it</h2>
              <p>That file is not a photo this browser can read. Try a JPG or PNG.</p>
            </>
          )}
        </div>

        <div className="choose">
          <input
            ref={input}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => { take(e.target.files[0]); e.target.value = '' }}
          />
          {status === 'failed' && own
            ? <button type="button" onClick={() => sort(photo)}>Try again</button>
            : <button type="button" onClick={() => input.current.click()}>Use my photo</button>}
          {own && (
            <button type="button" className="clear" onClick={() => show(samples[1])}>Clear</button>
          )}
        </div>
      </main>

      <footer>
        <p>Every city sorts a little differently so check your local rules too.</p>
        <a href="https://github.com/svnsvnsvn/gather">Code on GitHub</a>
      </footer>
    </div>
  )
}

export default App
