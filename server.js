const express = require("express")
const fetch = require("node-fetch")
const app = express()
const PORT = 3000

// Middleware to parse JSON bodies
app.use(express.json())

// In-memory database to store shortened URLs
const urlDatabase = {}

// Function to generate a short code
function generateShortCode() {
  return Math.random().toString(36).substring(2, 7)
}

// Route to shorten a URL
app.post("/api/shorten", (req, res) => {
  const { originalUrl } = req.body
  if (!originalUrl) {
    return res.status(400).send("Original URL is required")
  }

  const shortCode = generateShortCode()
  urlDatabase[shortCode] = {
    originalUrl,
    visits: 0,
    createdAt: new Date(),
    creatorIP: req.ip,
  }

  res.json({ shortCode })
})

// Route to redirect to the original URL
app.get("/:shortCode", (req, res) => {
  const { shortCode } = req.params
  const urlEntry = urlDatabase[shortCode]

  if (urlEntry) {
    urlEntry.visits++
    res.redirect(urlEntry.originalUrl)
  } else {
    res.status(404).send("Short URL not found")
  }
})

// View statistics for shortened URL
app.get("/:shortCode/view", async (req, res) => {
  const { shortCode } = req.params

  try {
    const response = await fetch(`http://localhost:${PORT}/api/stats/${shortCode}`)
    const stats = await response.json()

    if (response.ok) {
      // HTML 파일을 읽어서 통계 데이터를 삽입
      const fs = require("fs")
      const path = require("path")

      let html = fs.readFileSync(path.join(__dirname, "view.html"), "utf8")

      // 통계 데이터를 HTML에 삽입
      html = html.replace("{{VISIT_COUNT}}", stats.visits.toLocaleString())
      html = html.replace("{{TRAFFIC_LEVEL}}", getTrafficLevel(stats.visits))
      html = html.replace("{{URL_SIZE}}", `${stats.originalUrl.length}자`)
      html = html.replace("{{ORIGINAL_URL}}", stats.originalUrl)
      html = html.replace("{{SHORTENED_URL}}", `${req.protocol}://${req.get("host")}/${stats.shortCode}`)
      html = html.replace("{{CREATION_DATE}}", new Date(stats.createdAt).toLocaleString("ko-KR"))
      html = html.replace("{{CREATOR_IP}}", maskIP(stats.creatorIP))
      html = html.replace("{{SHORT_CODE}}", shortCode)

      res.send(html)
    } else {
      res.status(404).send("통계를 찾을 수 없습니다.")
    }
  } catch (error) {
    console.error("View stats error:", error)
    res.status(500).send("서버 오류가 발생했습니다.")
  }
})

// Route to get statistics for a shortened URL
app.get("/api/stats/:shortCode", (req, res) => {
  const { shortCode } = req.params
  const urlEntry = urlDatabase[shortCode]

  if (urlEntry) {
    res.json(urlEntry)
  } else {
    res.status(404).send("Short URL not found")
  }
})

// 헬퍼 함수들 추가
function getTrafficLevel(visits) {
  if (visits === 0) return "트래픽 없음"
  if (visits < 10) return "낮음"
  if (visits < 50) return "보통"
  if (visits < 100) return "높음"
  return "매우 높음"
}

function maskIP(ip) {
  const parts = ip.split(".")
  if (parts.length === 4) {
    return `${parts[0]}.***.***.${parts[3]}`
  }
  const length = ip.length
  if (length <= 6) return ip
  const start = ip.substring(0, Math.floor(length * 0.3))
  const end = ip.substring(Math.ceil(length * 0.7))
  return `${start}***${end}`
}

// Start the server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`)
})
