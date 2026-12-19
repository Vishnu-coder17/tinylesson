"use strict";

/* ==========================================================================
   TinyLesson — Zero-Backend Interactive Micro-Lesson Engine
   Preserves exact #v1= CompressionStream('deflate-raw') link compatibility.
   ========================================================================== */

const URL_BUDGET_CHARS = 2000;
const HASH_PREFIX = "#v1=";

const SAMPLE_LESSON = {
  t: "How Binary Search Works in 4 Steps",
  s: [
    "Step 1: Start with a sorted list of values — for example [2, 5, 8, 12, 16, 23, 38, 56, 72, 91]. We want to find 23 fast.",
    "HINT: Why must the list be sorted before jumping to the middle item?",
    "Step 2: Check the exact middle value (16). Since 23 is larger than 16, we safely throw away the entire left half in one move.",
    "Q: After checking 16, which half of the list remains? | A: The right half: [23, 38, 56, 72, 91]. Half the work is already gone.",
    "Step 3: Repeat on the remaining slice. Check the new middle (56). Since 23 is smaller, drop the right side and keep [23, 38]. Next check lands directly on 23.",
    "Q: In a sorted list of 1,024 items, what is the worst-case number of checks? | A: Only 10 checks (log2 of 1,024 = 10), compared to 1,024 with a linear scan.",
  ],
};

// --- 1. CORE COMPRESSION & PARSING LOGIC (Exact #v1= Compatibility) ---

async function packDataIntoUrl(lessonObject) {
  const jsonString = JSON.stringify(lessonObject);
  const textBytes = new TextEncoder().encode(jsonString);

  const stream = new CompressionStream("deflate-raw");
  const writer = stream.writable.getWriter();
  writer.write(textBytes);
  writer.close();

  const compressedBuffer = await new Response(stream.readable).arrayBuffer();
  const compressedBytes = new Uint8Array(compressedBuffer);

  let binaryString = "";
  for (let i = 0; i < compressedBytes.length; i++) {
    binaryString += String.fromCharCode(compressedBytes[i]);
  }

  const encoded = btoa(binaryString)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  return { encoded, rawBytes: textBytes.length, finalChars: encoded.length };
}

async function unpackDataFromUrl(encodedString) {
  if (!encodedString || typeof encodedString !== "string") {
    throw new Error("Empty link payload.");
  }

  let base64 = encodedString.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) base64 += "=";

  const binaryString = atob(base64);
  const compressedBytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    compressedBytes[i] = binaryString.charCodeAt(i);
  }

  const stream = new DecompressionStream("deflate-raw");
  const writer = stream.writable.getWriter();
  writer.write(compressedBytes);
  writer.close();

  const decompressedBuffer = await new Response(stream.readable).arrayBuffer();
  const jsonString = new TextDecoder().decode(decompressedBuffer);
  const parsed = JSON.parse(jsonString);

  if (
    !parsed ||
    typeof parsed !== "object" ||
    typeof parsed.t !== "string" ||
    !Array.isArray(parsed.s) ||
    !parsed.s.every((item) => typeof item === "string")
  ) {
    throw new Error("Invalid lesson schema.");
  }

  return parsed;
}

function parseStepsInput(rawText) {
  if (!rawText || typeof rawText !== "string") return [];
  return rawText
    .trim()
    .split(/\n\s*\n/)
    .map((step) => step.trim())
    .filter(Boolean);
}

function classifyStep(rawText) {
  if (rawText.startsWith("Q:") && rawText.includes("| A:")) {
    const splitIndex = rawText.indexOf("| A:");
    const question = rawText.slice(2, splitIndex).trim();
    const answer = rawText.slice(splitIndex + 4).trim();
    if (question && answer) {
      return { type: "quiz", question, answer };
    }
  }

  if (rawText.startsWith("HINT:")) {
    const hint = rawText.slice(5).trim();
    if (hint) {
      return { type: "hint", hint };
    }
  }

  return { type: "plain", text: rawText };
}

function countStepTypes(stepsArray) {
  let hints = 0;
  let quizzes = 0;
  for (const raw of stepsArray) {
    const parsed = classifyStep(raw);
    if (parsed.type === "hint") hints++;
    else if (parsed.type === "quiz") quizzes++;
  }
  return { total: stepsArray.length, hints, quizzes };
}

function computeSizeMetrics({ rawBytes, finalChars, baseUrlLength }) {
  const hashLength = HASH_PREFIX.length + finalChars;
  const fullUrlChars = baseUrlLength + hashLength;
  const savedBytes = Math.max(0, rawBytes - finalChars);
  const savedPercent =
    rawBytes > 0 ? Math.max(0, Math.round((1 - finalChars / rawBytes) * 100)) : 0;
  const ratio = Math.min(1, fullUrlChars / URL_BUDGET_CHARS);

  let label = "Tiny · SMS friendly";
  let tone = "great";
  if (fullUrlChars > 2000) {
    label = "Large · Trim to shrink";
    tone = "heavy";
  } else if (fullUrlChars > 1200) {
    label = "Medium · Fast share";
    tone = "warn";
  } else if (fullUrlChars > 500) {
    label = "Compact · Instant on 2G";
    tone = "good";
  }

  return {
    fullUrlChars,
    payloadChars: finalChars,
    hashLength,
    rawBytes,
    savedBytes,
    savedPercent,
    ratio,
    label,
    tone,
  };
}

function buildWhatsAppUrl(title, shareUrl) {
  const safeTitle = title || "Untitled Lesson";
  const message = `Check out this quick interactive lesson: "${safeTitle}"\n\nOpen it instantly (zero download):\n${shareUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

// --- 2. DOM INITIALIZATION ---

if (typeof document !== "undefined") {
  const brandLink = document.getElementById("brand-link");
  const newLessonBtn = document.getElementById("new-lesson-btn");

  const editorView = document.getElementById("editor-view");
  const viewerView = document.getElementById("viewer-view");
  const errorView = document.getElementById("error-view");

  const titleInput = document.getElementById("title-input");
  const stepsInput = document.getElementById("steps-input");
  const sampleBtn = document.getElementById("sample-btn");
  const insertHintBtn = document.getElementById("insert-hint-btn");
  const insertQuizBtn = document.getElementById("insert-quiz-btn");
  const clearBtn = document.getElementById("clear-btn");
  const shareBtn = document.getElementById("share-btn");
  const editorNotice = document.getElementById("editor-notice");

  const meterStatus = document.getElementById("meter-status");
  const meterTrack = document.getElementById("meter-track");
  const meterFill = document.getElementById("meter-fill");
  const meterUrlChars = document.getElementById("meter-url-chars");
  const meterSaving = document.getElementById("meter-saving");
  const meterRawBytes = document.getElementById("meter-raw-bytes");
  const meterPayloadChars = document.getElementById("meter-payload-chars");
  const meterSavedBytes = document.getElementById("meter-saved-bytes");
  const meterBreakdown = document.getElementById("meter-breakdown");
  const meterNote = document.getElementById("meter-note");

  const displayTitle = document.getElementById("display-title");
  const viewerMeta = document.getElementById("viewer-meta");
  const stepCounter = document.getElementById("step-counter");
  const progressTrack = document.getElementById("lesson-progress-track");
  const progressFill = document.getElementById("lesson-progress-fill");
  const viewerNotice = document.getElementById("viewer-notice");
  const stepsContainer = document.getElementById("steps-container");

  const completionCard = document.getElementById("completion-card");
  const confettiLayer = document.getElementById("confetti-layer");
  const completionSummary = document.getElementById("completion-summary");
  const whatsappShareBtn = document.getElementById("whatsapp-share-btn");
  const completionCopyBtn = document.getElementById("completion-copy-btn");
  const replayBtn = document.getElementById("replay-btn");
  const completionRemixBtn = document.getElementById("completion-remix-btn");

  const viewerControls = document.getElementById("viewer-controls");
  const viewerKeyboardHint = document.getElementById("viewer-keyboard-hint");
  const nextStepBtn = document.getElementById("next-step-btn");
  const copyBtn = document.getElementById("copy-btn");
  const remixBtn = document.getElementById("remix-btn");
  const errorHomeBtn = document.getElementById("error-home-btn");

  // App state
  let currentTitle = "";
  let currentSteps = [];
  let currentStepIndex = 0;
  let currentShareUrl = "";
  let lastCompressionStats = null;
  let meterTimer = null;
  let meterRequestId = 0;
  let copyTimerMap = new WeakMap();

  function getBaseUrl() {
    return window.location.href.split("#")[0];
  }

  function setView(mode) {
    editorView.hidden = mode !== "editor";
    viewerView.hidden = mode !== "viewer";
    errorView.hidden = mode !== "error";
    newLessonBtn.hidden = mode === "editor";
  }

  function showNotice(el, message, variant = "info") {
    el.textContent = message;
    el.className = `notice notice-${variant}`;
    el.hidden = false;
  }

  function hideNotice(el) {
    el.hidden = true;
    el.textContent = "";
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }

    try {
      const temp = document.createElement("textarea");
      temp.value = text;
      temp.setAttribute("readonly", "");
      temp.style.position = "fixed";
      temp.style.opacity = "0";
      temp.style.pointerEvents = "none";
      document.body.appendChild(temp);
      temp.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(temp);
      return ok;
    } catch {
      return false;
    }
  }

  function flashCopyButton(btn, originalLabel, success) {
    const existing = copyTimerMap.get(btn);
    if (existing) clearTimeout(existing);

    btn.textContent = success ? "Copied! ✓" : "Select URL";
    if (success) btn.classList.add("btn-copied");

    const timer = setTimeout(() => {
      btn.textContent = originalLabel;
      btn.classList.remove("btn-copied");
    }, 2000);
    copyTimerMap.set(btn, timer);
  }

  // --- 3. LIVE URL SIZE METER ---

  function renderIdleMeter() {
    meterStatus.textContent = "Waiting for steps";
    meterStatus.dataset.tone = "idle";
    meterTrack.setAttribute("aria-valuenow", "0");
    meterFill.style.transform = "scaleX(0)";
    meterFill.dataset.tone = "great";
    meterUrlChars.textContent = "0";
    meterSaving.textContent = "Start typing to measure";
    meterSaving.dataset.muted = "true";
    meterRawBytes.textContent = "0 B";
    meterPayloadChars.textContent = "0 chars";
    meterSavedBytes.textContent = "0 B";
    meterBreakdown.textContent = "0 steps";
    meterNote.textContent =
      "Links use browser-native deflate-raw compression (#v1=), so nothing is ever uploaded to a server.";
  }

  function renderBreakdownText(stepsArray) {
    const { total, hints, quizzes } = countStepTypes(stepsArray);
    const parts = [`${total} ${total === 1 ? "step" : "steps"}`];
    if (hints > 0) parts.push(`${hints} ${hints === 1 ? "hint" : "hints"}`);
    if (quizzes > 0)
      parts.push(`${quizzes} ${quizzes === 1 ? "quick check" : "quick checks"}`);

    meterBreakdown.textContent = "";
    parts.forEach((part, idx) => {
      if (idx > 0) {
        const sep = document.createElement("span");
        sep.className = "meta-sep";
        sep.setAttribute("aria-hidden", "true");
        sep.textContent = "·";
        meterBreakdown.appendChild(sep);
      }
      const span = document.createElement("span");
      span.textContent = part;
      meterBreakdown.appendChild(span);
    });
  }

  async function updateSizeMeterNow() {
    const requestId = ++meterRequestId;
    const title = titleInput.value.trim();
    const stepsArray = parseStepsInput(stepsInput.value);

    if (stepsArray.length === 0) {
      if (!title) {
        renderIdleMeter();
        return;
      }
      renderBreakdownText([]);
      meterStatus.textContent = "Add a step";
      meterStatus.dataset.tone = "idle";
      meterTrack.setAttribute("aria-valuenow", "0");
      meterFill.style.transform = "scaleX(0)";
      meterUrlChars.textContent = "0";
      meterSaving.textContent = "Needs at least 1 step";
      meterSaving.dataset.muted = "true";
      meterRawBytes.textContent = "0 B";
      meterPayloadChars.textContent = "0 chars";
      meterSavedBytes.textContent = "0 B";
      return;
    }

    const lessonObject = { t: title || "Untitled Lesson", s: stepsArray };
    try {
      const { rawBytes, finalChars } = await packDataIntoUrl(lessonObject);
      if (requestId !== meterRequestId) return; // Ignore stale compression result

      const metrics = computeSizeMetrics({
        rawBytes,
        finalChars,
        baseUrlLength: getBaseUrl().length,
      });

      meterStatus.textContent = metrics.label;
      meterStatus.dataset.tone = metrics.tone;
      meterTrack.setAttribute(
        "aria-valuenow",
        String(Math.min(URL_BUDGET_CHARS, metrics.fullUrlChars))
      );
      meterFill.style.transform = `scaleX(${Math.max(0.03, metrics.ratio)})`;
      meterFill.dataset.tone = metrics.tone;

      meterUrlChars.textContent = metrics.fullUrlChars.toLocaleString();
      if (metrics.savedPercent > 0) {
        meterSaving.textContent = `${metrics.savedPercent}% smaller`;
        meterSaving.dataset.muted = "false";
      } else {
        meterSaving.textContent = "Short text (minimal deflate gain)";
        meterSaving.dataset.muted = "true";
      }

      meterRawBytes.textContent = formatBytes(metrics.rawBytes);
      meterPayloadChars.textContent = `${metrics.payloadChars.toLocaleString()} chars`;
      meterSavedBytes.textContent =
        metrics.savedBytes > 0
          ? `${formatBytes(metrics.savedBytes)} (${metrics.savedPercent}%)`
          : "0 B (very short)";

      renderBreakdownText(stepsArray);

      if (metrics.fullUrlChars > URL_BUDGET_CHARS) {
        meterNote.textContent =
          "Heads up: links above 2,000 chars may be trimmed by older SMS apps. Trimming wording keeps links instant.";
      } else {
        meterNote.textContent =
          "Measured live with deflate-raw (#v1=). Older TinyLesson links remain 100% compatible.";
      }
    } catch {
      if (requestId !== meterRequestId) return;
      meterStatus.textContent = "Live check unavailable";
      meterStatus.dataset.tone = "warn";
    }
  }

  function scheduleSizeMeter() {
    clearTimeout(meterTimer);
    meterTimer = setTimeout(updateSizeMeterNow, 90);
  }

  // --- 4. STEP CARD BUILDER (Safe DOM APIs Only) ---

  function buildStepElement(rawText, index) {
    const parsed = classifyStep(rawText);
    const card = document.createElement("article");
    card.className = "step-card";

    const meta = document.createElement("div");
    meta.className = "step-meta";

    const typeLabel = document.createElement("span");
    typeLabel.className = "step-type-label";

    const indexLabel = document.createElement("span");
    indexLabel.textContent = `Step ${index + 1}`;

    meta.appendChild(typeLabel);
    meta.appendChild(indexLabel);
    card.appendChild(meta);

    if (parsed.type === "quiz") {
      card.classList.add("step-card--quiz");
      typeLabel.textContent = "Quick Check";

      const qEl = document.createElement("p");
      qEl.className = "step-body";
      qEl.textContent = parsed.question;

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "quiz-toggle";
      toggleBtn.setAttribute("aria-expanded", "false");
      toggleBtn.textContent = "Show Answer";

      const answerWrap = document.createElement("div");
      answerWrap.className = "step-reveal-content quiz-answer";
      answerWrap.hidden = true;

      const answerHeader = document.createElement("div");
      answerHeader.className = "quiz-answer-label";
      answerHeader.textContent = "✓ Answer";

      const answerBody = document.createElement("div");
      answerBody.textContent = parsed.answer;

      answerWrap.appendChild(answerHeader);
      answerWrap.appendChild(answerBody);

      toggleBtn.addEventListener("click", () => {
        answerWrap.hidden = false;
        toggleBtn.setAttribute("aria-expanded", "true");
        toggleBtn.hidden = true;
      });

      card.appendChild(qEl);
      card.appendChild(toggleBtn);
      card.appendChild(answerWrap);
      return card;
    }

    if (parsed.type === "hint") {
      card.classList.add("step-card--hint");
      typeLabel.textContent = "Hint";

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "hint-toggle";
      toggleBtn.setAttribute("aria-expanded", "false");
      toggleBtn.textContent = "Tap to Reveal Hint";

      const hintBody = document.createElement("div");
      hintBody.className = "step-reveal-content";
      hintBody.textContent = parsed.hint;
      hintBody.hidden = true;

      toggleBtn.addEventListener("click", () => {
        hintBody.hidden = false;
        toggleBtn.setAttribute("aria-expanded", "true");
        toggleBtn.hidden = true;
      });

      card.appendChild(toggleBtn);
      card.appendChild(hintBody);
      return card;
    }

    typeLabel.textContent = "Concept";
    const bodyEl = document.createElement("p");
    bodyEl.className = "step-body";
    bodyEl.textContent = parsed.text;
    card.appendChild(bodyEl);
    return card;
  }

  // --- 5. CONFETTI & COMPLETION CARD ---

  function triggerConfetti() {
    confettiLayer.textContent = "";
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const palette = ["#38bdf8", "#4ade80", "#fbbf24", "#c084fc", "#f1f5f9"];
    const pieces = 18;

    for (let i = 0; i < pieces; i++) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      const angle = (Math.PI * 2 * i) / pieces - Math.PI / 2;
      const distance = 90 + (i % 4) * 38;
      const dx = Math.round(Math.cos(angle) * distance);
      const dy = Math.round(Math.sin(angle) * (distance * 0.8) - 24);
      const rot = (i % 2 === 0 ? 1 : -1) * (180 + (i * 29) % 240);

      piece.style.backgroundColor = palette[i % palette.length];
      piece.style.setProperty("--dx", `${dx}px`);
      piece.style.setProperty("--dy", `${dy}px`);
      piece.style.setProperty("--rot", `${rot}deg`);
      piece.style.setProperty("--delay", `${(i % 5) * 35}ms`);
      confettiLayer.appendChild(piece);
    }
  }

  function showCompletionCard() {
    const total = currentSteps.length;
    const shareUrl = currentShareUrl || window.location.href;
    const sizeInfo = lastCompressionStats
      ? ` This entire lesson traveled in just ${lastCompressionStats.finalChars} compressed characters.`
      : "";

    completionSummary.textContent = `You finished all ${total} ${
      total === 1 ? "step" : "steps"
    }.${sizeInfo}`;

    whatsappShareBtn.href = buildWhatsAppUrl(currentTitle, shareUrl);
    completionCard.hidden = false;
    viewerControls.hidden = true;
    viewerKeyboardHint.hidden = true;

    triggerConfetti();

    requestAnimationFrame(() => {
      completionCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  // --- 6. LESSON PLAYER ---

  function updateProgress() {
    const total = currentSteps.length;
    const percent = total > 0 ? Math.round((currentStepIndex / total) * 100) : 0;
    const ratio = total > 0 ? currentStepIndex / total : 0;
    const isComplete = total > 0 && currentStepIndex >= total;

    stepCounter.textContent = `${currentStepIndex} / ${total}`;
    progressTrack.setAttribute("aria-valuenow", String(percent));
    progressFill.style.transform = `scaleX(${ratio})`;
    progressFill.dataset.complete = String(isComplete);

    if (isComplete) {
      showCompletionCard();
    } else {
      completionCard.hidden = true;
      viewerControls.hidden = false;
      viewerKeyboardHint.hidden = false;
      const remaining = total - currentStepIndex;
      const labelNode = nextStepBtn.firstChild;
      if (labelNode && labelNode.nodeType === Node.TEXT_NODE) {
        labelNode.textContent =
          remaining === 1 ? "Reveal Final Step " : "Reveal Next Step ";
      }
    }
  }

  function showNextStep(shouldScroll = true) {
    if (currentStepIndex >= currentSteps.length) return;

    const stepEl = buildStepElement(
      currentSteps[currentStepIndex],
      currentStepIndex
    );
    stepsContainer.appendChild(stepEl);
    currentStepIndex++;
    updateProgress();

    if (shouldScroll && currentStepIndex > 1 && currentStepIndex < currentSteps.length) {
      requestAnimationFrame(() => {
        stepEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    }
  }

  function startLesson(lessonData, options = {}) {
    currentTitle = lessonData.t;
    currentSteps = lessonData.s;
    currentStepIndex = 0;
    currentShareUrl = options.shareUrl || window.location.href;
    lastCompressionStats = options.stats || null;

    setView("viewer");
    displayTitle.textContent = currentTitle;

    const { hints, quizzes } = countStepTypes(currentSteps);
    const metaParts = [`${currentSteps.length} ${currentSteps.length === 1 ? "step" : "steps"}`];
    if (hints > 0) metaParts.push(`${hints} ${hints === 1 ? "hint" : "hints"}`);
    if (quizzes > 0)
      metaParts.push(`${quizzes} ${quizzes === 1 ? "quick check" : "quick checks"}`);
    viewerMeta.textContent = metaParts.join(" · ");

    if (options.noticeMessage) {
      showNotice(viewerNotice, options.noticeMessage, "success");
    } else {
      hideNotice(viewerNotice);
    }

    stepsContainer.textContent = "";
    completionCard.hidden = true;
    viewerControls.hidden = false;

    showNextStep(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function returnToEditor({ populateFromCurrent = false, notice = "" } = {}) {
    if (populateFromCurrent && currentSteps.length > 0) {
      titleInput.value = currentTitle;
      stepsInput.value = currentSteps.join("\n\n");
    }

    if (window.location.hash) {
      const base = window.location.href.split("#")[0];
      try {
        history.replaceState(null, "", base);
      } catch {
        window.location.hash = "";
      }
    }

    setView("editor");
    if (notice) {
      showNotice(editorNotice, notice, "info");
    } else {
      hideNotice(editorNotice);
    }
    updateSizeMeterNow();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function insertSnippet(snippet) {
    const current = stepsInput.value.trimEnd();
    stepsInput.value = current ? `${current}\n\n${snippet}` : snippet;
    stepsInput.focus();
    const end = stepsInput.value.length;
    stepsInput.setSelectionRange(end, end);
    hideNotice(editorNotice);
    scheduleSizeMeter();
  }

  // --- 7. EVENT LISTENERS ---

  titleInput.addEventListener("input", () => {
    hideNotice(editorNotice);
    scheduleSizeMeter();
  });

  stepsInput.addEventListener("input", () => {
    hideNotice(editorNotice);
    scheduleSizeMeter();
  });

  sampleBtn.addEventListener("click", () => {
    titleInput.value = SAMPLE_LESSON.t;
    stepsInput.value = SAMPLE_LESSON.s.join("\n\n");
    showNotice(
      editorNotice,
      "Sample lesson loaded — tweak anything or click Shrink & Create Link to test it.",
      "info"
    );
    updateSizeMeterNow();
    shareBtn.focus({ preventScroll: true });
  });

  insertHintBtn.addEventListener("click", () => {
    insertSnippet("HINT: Write a clue that helps learners think before revealing.");
  });

  insertQuizBtn.addEventListener("click", () => {
    insertSnippet("Q: Write your quick-check question? | A: Write the concise answer here.");
  });

  clearBtn.addEventListener("click", () => {
    titleInput.value = "";
    stepsInput.value = "";
    hideNotice(editorNotice);
    renderIdleMeter();
    titleInput.focus();
  });

  shareBtn.addEventListener("click", async () => {
    const title = titleInput.value.trim() || "Untitled Lesson";
    const stepsArray = parseStepsInput(stepsInput.value);

    if (stepsArray.length === 0) {
      showNotice(
        editorNotice,
        "Add at least one step (or tap Sample Lesson) before creating a link.",
        "error"
      );
      stepsInput.focus();
      return;
    }

    shareBtn.disabled = true;
    try {
      const lessonData = { t: title, s: stepsArray };
      const { encoded, rawBytes, finalChars } = await packDataIntoUrl(lessonData);
      const nextHash = HASH_PREFIX + encoded;

      try {
        history.pushState(null, "", nextHash);
      } catch {
        window.location.hash = nextHash;
      }
      const shareUrl = window.location.href;
      const copied = await copyText(shareUrl);

      const savedPercent =
        rawBytes > 0 ? Math.max(0, Math.round((1 - finalChars / rawBytes) * 100)) : 0;

      const noticeMessage = copied
        ? `Link copied! Compressed ${formatBytes(rawBytes)} → ${finalChars} chars (${savedPercent}% smaller).`
        : `Link ready! Compressed ${formatBytes(rawBytes)} → ${finalChars} chars (${savedPercent}% smaller).`;

      startLesson(lessonData, {
        shareUrl,
        stats: { rawBytes, finalChars, savedPercent },
        noticeMessage,
      });
    } catch {
      showNotice(
        editorNotice,
        "Could not compress this lesson in your browser. Please try again with a modern browser.",
        "error"
      );
    } finally {
      shareBtn.disabled = false;
    }
  });

  nextStepBtn.addEventListener("click", () => showNextStep(true));

  copyBtn.addEventListener("click", async () => {
    const copied = await copyText(currentShareUrl || window.location.href);
    flashCopyButton(copyBtn, "Copy Link", copied);
  });

  completionCopyBtn.addEventListener("click", async () => {
    const copied = await copyText(currentShareUrl || window.location.href);
    flashCopyButton(completionCopyBtn, "Copy Link", copied);
  });

  replayBtn.addEventListener("click", () => {
    stepsContainer.textContent = "";
    currentStepIndex = 0;
    completionCard.hidden = true;
    viewerControls.hidden = false;
    showNextStep(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  const handleRemix = () => {
    returnToEditor({
      populateFromCurrent: true,
      notice: "Remix loaded — edit anything and click Shrink & Create Link.",
    });
  };

  remixBtn.addEventListener("click", handleRemix);
  completionRemixBtn.addEventListener("click", handleRemix);

  newLessonBtn.addEventListener("click", () => {
    returnToEditor({ populateFromCurrent: false });
  });

  errorHomeBtn.addEventListener("click", () => {
    returnToEditor({ populateFromCurrent: false });
  });

  brandLink.addEventListener("click", (event) => {
    event.preventDefault();
    returnToEditor({ populateFromCurrent: false });
  });

  // Keyboard Navigation: Space or Right Arrow reveals the next step in Viewer Mode
  document.addEventListener("keydown", (event) => {
    if (viewerView.hidden) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const target = event.target;
    const tagName = target && target.tagName ? target.tagName.toUpperCase() : "";
    const isTypingField =
      tagName === "INPUT" ||
      tagName === "TEXTAREA" ||
      tagName === "SELECT" ||
      Boolean(target && target.isContentEditable);

    if (isTypingField) return;

    const isSpace = event.code === "Space" || event.key === " ";
    const isArrowRight = event.key === "ArrowRight";

    if (!isSpace && !isArrowRight) return;

    // Avoid double-firing Space when focus is already on a button or link
    if (isSpace && (tagName === "BUTTON" || tagName === "A")) return;

    if (currentStepIndex < currentSteps.length) {
      event.preventDefault();
      showNextStep(true);
    }
  });

  // --- 8. URL HASH LOADER ---

  async function loadLessonFromUrl() {
    const hash = window.location.hash;
    if (!hash || !hash.startsWith(HASH_PREFIX)) {
      setView("editor");
      updateSizeMeterNow();
      return;
    }

    try {
      const encoded = hash.slice(HASH_PREFIX.length);
      const lessonData = await unpackDataFromUrl(encoded);
      const rawBytes = new TextEncoder().encode(JSON.stringify(lessonData)).length;
      const finalChars = encoded.length;
      const savedPercent =
        rawBytes > 0 ? Math.max(0, Math.round((1 - finalChars / rawBytes) * 100)) : 0;

      startLesson(lessonData, {
        shareUrl: window.location.href,
        stats: { rawBytes, finalChars, savedPercent },
      });
    } catch {
      setView("error");
    }
  }

  window.addEventListener("hashchange", loadLessonFromUrl);
  loadLessonFromUrl();
}
