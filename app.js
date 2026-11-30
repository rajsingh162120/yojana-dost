/**
 * Yojana Dost — Voice-First Conversational Flow
 * Supports Devanagari Marathi, Hinglish, and English mixed voice input,
 * mandatory anti-mishearing confirmation, and green-tick document checklist.
 */
(function () {
  "use strict";

  const STORAGE_KEY = "yojana_dost_checklist_v3";
  let pendingProfile = null;
  let lastMatched = [];
  let activeRecognition = null;
  let silenceTimer = null;

  const el = {
    micBtn: document.getElementById("micBtn"),
    micLabel: document.getElementById("micLabel"),
    waveBox: document.getElementById("waveBox"),
    status: document.getElementById("status"),
    heard: document.getElementById("heard"),
    langSelect: document.getElementById("langSelect"),
    confirmCard: document.getElementById("confirmCard"),
    confirmQuestion: document.getElementById("confirmQuestion"),
    confirmHint: document.getElementById("confirmHint"),
    confirmYesBtn: document.getElementById("confirmYesBtn"),
    confirmNoBtn: document.getElementById("confirmNoBtn"),
    results: document.getElementById("results"),
    askChecklistCard: document.getElementById("askChecklistCard"),
    checklistYesBtn: document.getElementById("checklistYesBtn"),
    checklistNoBtn: document.getElementById("checklistNoBtn"),
    checklistCard: document.getElementById("checklistCard"),
    checklist: document.getElementById("checklist"),
    checklistProgress: document.getElementById("checklistProgress"),
    speakChecklistBtn: document.getElementById("speakChecklistBtn"),
    land: document.getElementById("land"),
    kids: document.getElementById("kids"),
    income: document.getElementById("income"),
    profileType: document.getElementById("profileType"),
    manualCheckBtn: document.getElementById("manualCheckBtn")
  };

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = String(text);
    return div.innerHTML;
  }

  function clearSilenceTimer() {
    if (silenceTimer) {
      clearTimeout(silenceTimer);
      silenceTimer = null;
    }
  }

  function setListeningUI(active, message) {
    el.micBtn.classList.toggle("listening", active);
    el.waveBox.hidden = !active;
    el.micLabel.textContent = active ? "AIKTOY..." : "BOLA";
    if (message) {
      el.status.textContent = message;
    }
  }

  /**
   * Converts Devanagari digits (०-९) and common Marathi/Hindi number words to ASCII digits.
   */
  function normalizeSpeechText(rawText) {
    const devDigits = "०१२३४५६७८९";
    let s = String(rawText || "")
      .toLowerCase()
      .replace(/[०-९]/g, (d) => String(devDigits.indexOf(d)));

    const wordMap = [
      [/(^|\s)(ek|एक)(?=\s|$|[,.!?])/g, "$11"],
      [/(^|\s)(don|do|दोन|दो)(?=\s|$|[,.!?])/g, "$12"],
      [/(^|\s)(teen|तीन)(?=\s|$|[,.!?])/g, "$13"],
      [/(^|\s)(char|चार)(?=\s|$|[,.!?])/g, "$14"],
      [/(^|\s)(paach|pach|panch|पाच|पांच)(?=\s|$|[,.!?])/g, "$15"],
      [/(^|\s)(daha|das|दहा|दस)(?=\s|$|[,.!?])/g, "$110"]
    ];
    wordMap.forEach(([regex, num]) => {
      s = s.replace(regex, num);
    });
    return s;
  }

  function speakText(text, onDone) {
    if (!("speechSynthesis" in window)) {
      if (typeof onDone === "function") onDone();
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = el.langSelect.value || "mr-IN";
    u.rate = 0.92;
    let called = false;
    const finish = () => {
      if (!called) {
        called = true;
        if (typeof onDone === "function") onDone();
      }
    };
    u.onend = finish;
    u.onerror = finish;
    window.speechSynthesis.speak(u);
    // Fallback timer only if browser speechSynthesis never fires onend
    setTimeout(finish, Math.max(3000, text.length * 90));
  }

  /**
   * Parses rural Marathi / Devanagari / Hindi / English mixed speech into a structured profile.
   */
  function parseSpeech(rawText) {
    const text = normalizeSpeechText(rawText);
    const profile = {
      land: 0,
      kids: 0,
      income: 12000,
      incomeExplicit: false,
      profileType: "farmer",
      isWoman: false,
      needsHousing: false,
      askedScheme: null,
      isMixedEnglish: /(scheme|acre|pm kisan|scholarship|ration|pmay)/i.test(rawText),
      summaryParts: [],
      understoodSomething: false
    };

    // Detect explicit scheme requests first
    if (/(pm kisan|kisan nidhi|पीएम किसान|किसान सम्मान)/.test(text)) {
      profile.askedScheme = "pmkisan";
      if (profile.land === 0) profile.land = 2;
      profile.understoodSomething = true;
    } else if (/(ladki|bahin|behna|लाडकी|बहीण)/.test(text)) {
      profile.askedScheme = "ladki_bahin";
      profile.isWoman = true;
      profile.profileType = "woman";
      profile.understoodSomething = true;
    } else if (/(scholarship|shishyavritti|शिष्यवृत्ती)/.test(text)) {
      profile.askedScheme = "scholarship";
      if (profile.kids === 0) profile.kids = 1;
      profile.understoodSomething = true;
    } else if (/(pmay|awas|घरकुल|आवास)/.test(text)) {
      profile.askedScheme = "pmay";
      profile.needsHousing = true;
      profile.understoodSomething = true;
    } else if (/(ration|dhaanya|रेशन|धान्य)/.test(text)) {
      profile.askedScheme = "ration";
      profile.understoodSomething = true;
    }

    // Match land (e.g. "2 ekar", "12 acre", "2 एकर जमीन")
    const landMatch = text.match(/(\d+)\s*(?:ekar|acre|ekad|ekra|jamin|sheti|एकर|एकड़|जमीन|शेती)/);
    if (landMatch) {
      profile.land = parseInt(landMatch[1], 10);
      profile.understoodSomething = true;
    } else if (/(bhumihin|jamin nahi|no land|जमीन नाही|भूमिहीन)/.test(text)) {
      profile.land = 0;
      profile.understoodSomething = true;
    } else if (/(jamin|sheti|जमीन|शेती)/.test(text) && profile.land === 0) {
      profile.land = 2;
      profile.understoodSomething = true;
    }

    // Match children count (e.g. "2 mula", "2 मुलं", "2 मुले", "1 mulgi")
    const kidsMatch = text.match(/(\d+)\s*(?:mul|mula|mule|mulam|mulgi|mulga|bacche|kids|child|मुल|मुलं|मुले|मुलगी|मुलगा|मुला|बच्चे)/);
    if (kidsMatch) {
      profile.kids = parseInt(kidsMatch[1], 10);
      profile.understoodSomething = true;
    } else if (/(mulgi|mulga|mule|shalet|school|मुलगी|मुलगा|मुलं|शाळेत)/.test(text) && profile.kids === 0) {
      profile.kids = 1;
      profile.understoodSomething = true;
    }

    // Match income numbers (4-6 digits not attached to land)
    const incExplicitMatch = text.match(/(?:utpanna|income|kamai|उत्पन्न|कमाई|पगार)\s*(\d{3,6})/);
    const anyBigNumber = text.match(/\b(\d{4,6})\b/);
    if (incExplicitMatch) {
      profile.income = parseInt(incExplicitMatch[1], 10);
      profile.incomeExplicit = true;
      profile.understoodSomething = true;
    } else if (anyBigNumber) {
      profile.income = parseInt(anyBigNumber[1], 10);
      profile.incomeExplicit = true;
      profile.understoodSomething = true;
    }

    // Match woman / mother & housing needs independently
    if (/(ghar|kachcha|awas|gharkul|घर|कच्चे|घरकुल)/.test(text)) {
      profile.needsHousing = true;
      profile.profileType = "housing";
      profile.understoodSomething = true;
    }
    if (/(mahila|aai|bai|ladki|bahin|behna|mother|woman|vidhva|महिला|आई|बाई|बहीण|विधवा)/.test(text)) {
      profile.isWoman = true;
      if (!profile.needsHousing) profile.profileType = "woman";
      profile.understoodSomething = true;
    }

    if (profile.land > 0) profile.summaryParts.push(`${profile.land} ekar jamin`);
    if (profile.kids > 0) profile.summaryParts.push(`${profile.kids} mula`);
    if (profile.incomeExplicit) profile.summaryParts.push(`utpanna ${profile.income} Rs`);
    if (profile.isWoman) profile.summaryParts.push("mahila / aai");
    if (profile.needsHousing) profile.summaryParts.push("ghar yojana garaj");

    if (profile.summaryParts.length === 0 && profile.understoodSomething) {
      profile.summaryParts.push(profile.askedScheme || "sarkari yojana mahiti");
    }

    return profile;
  }

  function syncManualDropdowns(profile) {
    if (profile.land >= 10) el.land.value = "10";
    else if (profile.land >= 5) el.land.value = "5";
    else if (profile.land >= 2) el.land.value = "2";
    else if (profile.land === 1) el.land.value = "1";
    else el.land.value = "0";

    el.kids.value = profile.kids >= 3 ? "3" : String(profile.kids);
    if (profile.income <= 5000) el.income.value = "5000";
    else if (profile.income <= 15000) el.income.value = "12000";
    else el.income.value = "25000";
    el.profileType.value = profile.profileType;
  }

  /**
   * Listens for a short yes/no voice reply for Confirmation or Checklist prompts.
   */
  function listenYesNo(onYes, onNo, hintEl) {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      if (activeRecognition) activeRecognition.abort();
    } catch (_e) {}

    const rec = new SpeechRec();
    activeRecognition = rec;
    rec.lang = el.langSelect.value || "mr-IN";
    rec.interimResults = false;

    if (hintEl) {
      hintEl.innerHTML = `🎤 <strong>Aiktoy...</strong> Bola: <strong>"Ho, barobar aahe"</strong> kinwa <strong>"Nahi, chukla"</strong>`;
    }

    rec.onresult = (event) => {
      activeRecognition = null;
      const ans = (event.results[0][0].transcript || "").toLowerCase();
      if (/(ho|hoy|haan|ha|yes|barobar|banva|thik|ok|हो|होय|बरोबर|बनवा|हाँ|हां)/.test(ans)) {
        onYes();
      } else if (/(nahi|no|chukla|nako|wrong|नाही|चुकलं|नको)/.test(ans)) {
        onNo();
      }
    };

    rec.onerror = () => {
      if (activeRecognition === rec) activeRecognition = null;
    };

    rec.onend = () => {
      if (activeRecognition === rec) activeRecognition = null;
    };

    try {
      rec.start();
    } catch (_e) {}
  }

  /**
   * Step 4: Mandatory confirmation before displaying schemes.
   */
  function askConfirmation(profile, transcript) {
    pendingProfile = profile;
    syncManualDropdowns(profile);

    const summary = profile.summaryParts.join(", ");
    const msg = `Tumhi mhanalat - ${summary}. Barobar aahe ka? Ho ki Nahi bola.`;

    el.results.innerHTML = "";
    el.askChecklistCard.hidden = true;
    el.checklistCard.hidden = true;
    el.confirmCard.hidden = false;
    el.confirmQuestion.textContent = `"${summary}" (Tumhi bolalat: "${transcript}")`;
    el.status.textContent = "Confirm kara: Ho ki Nahi bola...";

    el.confirmCard.scrollIntoView({ behavior: "smooth", block: "center" });

    speakText(msg, () => {
      if (!el.confirmCard.hidden) {
        listenYesNo(handleConfirmYes, handleConfirmNo, el.confirmHint);
      }
    });
  }

  function handleConfirmYes() {
    if (!pendingProfile) return;
    el.confirmCard.hidden = true;
    showMatchedSchemes(pendingProfile);
  }

  function handleConfirmNo() {
    pendingProfile = null;
    el.confirmCard.hidden = true;
    el.status.textContent = "Sorry, parat bola — mic dabun halu bola.";
    speakText("Sorry, parat bola.", () => {
      startMainListening();
    });
  }

  /**
   * Step 6: Speak & render big scheme cards + direct Checklist trigger & voice prompt.
   */
  function showMatchedSchemes(profile) {
    const schemes = window.YOJANA_SCHEMES || [];
    const matched = schemes.filter((s) => s.need(profile));
    lastMatched = matched;

    const spokenSummaryList = matched
      .slice(0, 3)
      .map((s, idx) => `${idx + 1}. ${s.spokenShort}`)
      .join(". ");

    const introSpeech = `Tumhala ${matched.length} yojana miltil. ${spokenSummaryList}.`;

    let html = `
      <div class="card card-summary">
        <h3>🎉 Tumhala ${matched.length} Yojana Miltil!</h3>
        <p class="muted">Khali kiti paisa milel, kay kagaz lagtil, ani kuthe jayche te dile aahe.</p>
        <div class="confirm-actions">
          <button id="speakAllBtn" class="btn btn-yellow" type="button">
            🔊 Saglya Yojana Aikva
          </button>
          <button id="openChecklistQuickBtn" class="btn btn-green" type="button">
            📋 Document Checklist Banva
          </button>
        </div>
      </div>
    `;

    matched.forEach((s) => {
      const docTags = s.docs
        .map((d) => `<span class="tag">📄 ${escapeHtml(d)}</span>`)
        .join("");

      html += `
        <article class="card scheme-card">
          <h3>${escapeHtml(s.icon)} ${escapeHtml(s.name)}</h3>
          <div class="benefit-amount">💵 Kiti Paisa Milel? ${escapeHtml(s.money)}</div>
          <p class="info-line">${escapeHtml(s.desc)}</p>
          <p class="info-line"><strong>📑 Kay Kagaz Lagtil?</strong><br>${docTags}</p>
          <div class="office-box">
            <strong>📍 Kuthe Jayche?</strong> ${escapeHtml(s.office)}<br>
            <strong>📞 Phone Number:</strong> ${escapeHtml(s.phone)}
          </div>
          <p class="meta-note">${escapeHtml(s.source)} • ⚠️ Kripaya Talathi office madhe ekda confirm kara.</p>
          <button class="btn btn-green speak-one-btn" type="button" data-id="${escapeHtml(s.id)}">
            🔊 Mala Aikva
          </button>
        </article>
      `;
    });

    el.results.innerHTML = html;

    const speakAllBtn = document.getElementById("speakAllBtn");
    if (speakAllBtn) {
      speakAllBtn.addEventListener("click", () => speakText(introSpeech));
    }

    const quickClBtn = document.getElementById("openChecklistQuickBtn");
    if (quickClBtn) {
      quickClBtn.addEventListener("click", () => buildChecklist(true));
    }

    el.results.querySelectorAll(".speak-one-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const s = matched.find((item) => item.id === btn.dataset.id);
        if (s) {
          speakText(
            `${s.name}. ${s.money}. Kagaz: ${s.docs.join(", ")}. Office: ${s.office}. Kripaya Talathi office madhe ekda confirm kara.`
          );
        }
      });
    });

    el.results.scrollIntoView({ behavior: "smooth", block: "start" });

    // Step 7: Show Checklist Question & listen for "Ho"
    el.askChecklistCard.hidden = false;
    el.status.textContent = "Yojana dakhavlya! Checklist banvaychi ka?";
    speakText(`${introSpeech} Tumhala checklist banvu ka? Ho ki Nahi bola.`, () => {
      if (!el.askChecklistCard.hidden) {
        listenYesNo(() => buildChecklist(true), () => {
          el.askChecklistCard.hidden = true;
        });
      }
    });
  }

  function loadChecklistState() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch (_e) {
      return {};
    }
  }

  function saveChecklistState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_e) {}
  }

  function updateChecklistProgress() {
    const boxes = el.checklist.querySelectorAll('input[type="checkbox"]');
    const done = Array.from(boxes).filter((b) => b.checked).length;
    el.checklistProgress.textContent = `${done} / ${boxes.length} Tayar`;
  }

  function buildChecklist(shouldSpeak = true) {
    el.askChecklistCard.hidden = true;
    const docs = new Set();
    lastMatched.forEach((s) => s.docs.forEach((d) => docs.add(d)));

    const saved = loadChecklistState();
    el.checklist.innerHTML = "";

    Array.from(docs).forEach((docName) => {
      const isChecked = saved[docName] !== undefined ? Boolean(saved[docName]) : true;

      const label = document.createElement("label");
      label.className = "check-item" + (isChecked ? " is-checked" : "");

      const tick = document.createElement("span");
      tick.className = "big-tick";
      tick.textContent = isChecked ? "✓" : "○";

      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = isChecked;
      cb.addEventListener("change", () => {
        const next = loadChecklistState();
        next[docName] = cb.checked;
        saveChecklistState(next);
        tick.textContent = cb.checked ? "✓" : "○";
        label.classList.toggle("is-checked", cb.checked);
        updateChecklistProgress();
      });

      const txt = document.createElement("span");
      txt.className = "doc-name";
      txt.textContent = docName;

      label.appendChild(tick);
      label.appendChild(cb);
      label.appendChild(txt);
      el.checklist.appendChild(label);
    });

    updateChecklistProgress();
    el.checklistCard.hidden = false;
    el.checklistCard.scrollIntoView({ behavior: "smooth", block: "center" });

    if (shouldSpeak) {
      speakText(
        `Tumchi document checklist tayar aahe. Sobat ${Array.from(docs).join(", ")} gheun Talathi office la jaa. Kripaya Talathi office madhe ekda confirm kara.`
      );
    }
  }

  function processSpokenInput(transcript, confidence) {
    el.heard.hidden = false;
    el.heard.innerHTML = `<strong>Tumhi mhanalat:</strong> "${escapeHtml(transcript)}"`;

    if (typeof confidence === "number" && confidence > 0 && confidence < 0.35) {
      el.status.textContent = "Awaaz barobar aala nahi, parat ekda halu bola.";
      speakText("Awaaz barobar aala nahi, parat ekda halu bola.");
      return;
    }

    const parsed = parseSpeech(transcript);
    if (!parsed.understoodSomething) {
      el.status.textContent = "Awaaz barobar aala nahi, parat ekda halu bola.";
      speakText("Awaaz barobar aala nahi, parat ekda halu bola.");
      return;
    }

    askConfirmation(parsed, transcript);
  }

  function startMainListening() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      el.status.textContent =
        "Chrome madhe Voice chalu hote. Aata khalcha sample button click kara kinwa Manual Mode wapra.";
      return;
    }

    if (activeRecognition) {
      try {
        activeRecognition.stop();
      } catch (_e) {}
      activeRecognition = null;
      clearSilenceTimer();
      setListeningUI(false, "Mic dabun bola...");
      return;
    }

    const rec = new SpeechRec();
    activeRecognition = rec;
    rec.lang = el.langSelect.value || "mr-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    setListeningUI(true, "Aiktoy... Halu bola...");

    clearSilenceTimer();
    silenceTimer = setTimeout(() => {
      if (activeRecognition === rec) {
        el.status.textContent = "Mi ithech aahe, tumhi bolu shakta.";
        speakText("Mi ithech aahe, tumhi bolu shakta.");
      }
    }, 5000);

    rec.onresult = (event) => {
      clearSilenceTimer();
      activeRecognition = null;
      setListeningUI(false, "Samajla! Confirm karat aahe...");
      const res = event.results[0][0];
      processSpokenInput(res.transcript || "", res.confidence);
    };

    rec.onerror = (event) => {
      clearSilenceTimer();
      activeRecognition = null;
      setListeningUI(false);
      if (event.error === "not-allowed") {
        el.status.textContent =
          "Mic permission deny zali. Browser madhe Allow kara kinwa khalche sample button daba.";
      } else {
        el.status.textContent = "Awaaz barobar aala nahi, parat ekda halu bola.";
        speakText("Awaaz barobar aala nahi, parat ekda halu bola.");
      }
    };

    rec.onend = () => {
      clearSilenceTimer();
      if (activeRecognition === rec) {
        activeRecognition = null;
        setListeningUI(false);
      }
    };

    try {
      rec.start();
    } catch (_e) {
      clearSilenceTimer();
      activeRecognition = null;
      setListeningUI(false, "Parat mic button daba.");
    }
  }

  function init() {
    el.micBtn.addEventListener("click", startMainListening);
    el.confirmYesBtn.addEventListener("click", handleConfirmYes);
    el.confirmNoBtn.addEventListener("click", handleConfirmNo);
    el.checklistYesBtn.addEventListener("click", () => buildChecklist(true));
    el.checklistNoBtn.addEventListener("click", () => {
      el.askChecklistCard.hidden = true;
    });

    el.speakChecklistBtn.addEventListener("click", () => {
      const docs = Array.from(el.checklist.querySelectorAll(".doc-name")).map(
        (s) => s.textContent
      );
      speakText(
        `Tumchi checklist tayar aahe. Sobat ${docs.join(", ")} gheun Talathi office la jaa.`
      );
    });

    el.manualCheckBtn.addEventListener("click", () => {
      const inc = parseInt(el.income.value, 10) || 12000;
      const pType = el.profileType.value;
      const profile = {
        land: parseInt(el.land.value, 10) || 0,
        kids: parseInt(el.kids.value, 10) || 0,
        income: inc,
        incomeExplicit: inc <= 8000,
        profileType: pType,
        isWoman: pType === "woman",
        needsHousing: pType === "housing",
        askedScheme: null,
        isMixedEnglish: false,
        summaryParts: []
      };
      showMatchedSchemes(profile);
    });

    document.querySelectorAll(".chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const text = chip.dataset.sample || "";
        processSpokenInput(text, 0.99);
      });
    });
  }

  init();
})();
