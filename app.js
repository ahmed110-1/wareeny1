/**
 * Warreeny (ورّيني) - AI Screen Copilot
 * Clean Vanilla JS Engine: View Router, Audio Lock, Offline Fallback, Gemini AI & Spotlight
 */

(() => {
  'use strict';

  /* ========================================================================
     1. CONFIGURATION & ELEVENLABS AUDIO MAP
     ======================================================================== */
  const GEMINI_TEXT_ENDPOINT =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';
  const STORAGE_KEY_API = 'warreeny_gemini_api_key';

  // Exact local MP3 files currently present in ./audio/
  const AUDIO_MAP = {
    welcome:
      './audio/ElevenLabs_2026-12-06T11_41_06_Mohsen - Egyptian Arabic Narrator_pvc_s50_sim75_v4.mp3',
    'step-bill-1':
      './audio/ElevenLabs_2026-12-06T11_42_35_Mohsen - Egyptian Arabic Narrator_pvc_s50_sim75_v4.mp3',
    'step-bill-2':
      './audio/ElevenLabs_2026-12-06T12_10_01_Mohsen - Egyptian Arabic Narrator_pvc_s50_sim75_v4.mp3',
    'step-bill-3':
      './audio/ElevenLabs_2026-12-06T11_44_12_Mohsen - Egyptian Arabic Narrator_pvc_s50_sim75_v4.mp3',
    'step-bill-success':
      './audio/ElevenLabs_2026-12-06T11_45_13_Mohsen - Egyptian Arabic Narrator_pvc_s50_sim75_v4.mp3',
    'step-google-1':
      './audio/ElevenLabs_2026-12-06T15_48_41_Mohsen - Egyptian Arabic Narrator_pvc_s50_sim75_v4.mp3',
    'step-google-2':
      './audio/ElevenLabs_2026-12-06T15_49_21_Mohsen - Egyptian Arabic Narrator_pvc_s50_sim75_v4.mp3',
    'step-google-3':
      './audio/ElevenLabs_2026-12-06T15_50_01_Mohsen - Egyptian Arabic Narrator_pvc_s50_sim75_v4.mp3',
    'step-google-5':
      './audio/ElevenLabs_2026-12-06T15_50_32_Mohsen - Egyptian Arabic Narrator_pvc_s50_sim75_v4.mp3',
    'step-google-success':
      './audio/ElevenLabs_2026-12-06T15_51_34_Mohsen - Egyptian Arabic Narrator_pvc_s50_sim75_v4.mp3',
    'step-scam-safe':
      './audio/ElevenLabs_2026-12-06T15_52_25_Mohsen - Egyptian Arabic Narrator_pvc_s50_sim75_v4.mp3'
  };

  /* ========================================================================
     2. CLEAN LOCAL AUDIO SYSTEM (SINGLE GLOBAL currentAudio LOCK)
     ======================================================================== */
  let currentAudio = null;
  let sharedAudioCtx = null;

  function normalizeArabic(text) {
    return String(text || '')
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  const AudioEngine = {
    unlock() {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!sharedAudioCtx) {
          sharedAudioCtx = new AudioCtx();
        }
        if (sharedAudioCtx.state === 'suspended') {
          sharedAudioCtx.resume().catch(() => {});
        }
      } catch (_) {
        // Ignore AudioContext restriction
      }
    },

    stop() {
      if (!currentAudio) return;
      try {
        currentAudio.pause();
        currentAudio.currentTime = 0;
      } catch (_) {
        // Ignore media reset errors
      }
      currentAudio = null;
    },

    play(audioKey, onStatusChange) {
      this.stop();

      const filePath = AUDIO_MAP[audioKey];
      if (!filePath) {
        console.log('[Warreeny Audio] No local MP3 mapped for step:', audioKey);
        if (onStatusChange) onStatusChange('wave');
        return;
      }

      console.log('[Warreeny Audio] Playing:', filePath);
      const audio = new Audio(filePath);
      currentAudio = audio;

      const fallbackToWave = () => {
        if (currentAudio === audio) {
          currentAudio = null;
        }
        if (onStatusChange) onStatusChange('wave');
      };

      audio.addEventListener(
        'playing',
        () => {
          if (currentAudio === audio && onStatusChange) {
            onStatusChange('mp3', filePath);
          }
        },
        { once: true }
      );

      audio.addEventListener('ended', fallbackToWave, { once: true });
      audio.addEventListener(
        'error',
        (err) => {
          console.warn('[Warreeny Audio] Failed to load:', filePath, err);
          fallbackToWave();
        },
        { once: true }
      );

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => {
          console.warn('[Warreeny Audio] Playback blocked/rejected:', filePath, err);
          fallbackToWave();
        });
      }
    }
  };

  /* ========================================================================
     3. OFFLINE DEMO FALLBACK SCENARIOS (WARM EGYPTIAN ARABIC)
     ======================================================================== */
  const SCREEN_STEPS = {
    welcome: {
      audioKey: 'welcome',
      target_id: null,
      spoken_arabic:
        'أهلاً بيك في ورّيني، مساعدك الذكي اللي هيشاورلك على الشاشة خطوة بخطوة بالعامية المصرية ويحميك من أي نصب.',
      is_scam_risk: false,
      scam_reason: ''
    },
    'bank-home': {
      audioKey: 'step-bill-1',
      target_id: 'btn-pay-electricity',
      spoken_arabic:
        'أهلاً بيك يا فندم في بنك النيل. عشان تدفع فاتورة الكهرباء، دوس على زرار "دفع فاتورة الكهرباء" اللي منوّر بالأخضر ده.',
      is_scam_risk: false,
      scam_reason: ''
    },
    'bank-bill': {
      audioKey: 'step-bill-2',
      target_id: 'input-meter-number',
      spoken_arabic:
        'ممتاز! دلوقتي اكتب رقم العداد بتاعك في الخانة المنوّرة دي، أو دوس على الزرار الصغير تحتها للكتابة السريعة.',
      is_scam_risk: false,
      scam_reason: ''
    },
    'bank-bill-ready': {
      audioKey: 'step-bill-3',
      target_id: 'btn-confirm-pay',
      spoken_arabic:
        'كده رقم العداد اتكتب تمام. دوس على زرار "تأكيد ودفع 340 ج.م" عشان نخلّص الفاتورة فوراً.',
      is_scam_risk: false,
      scam_reason: ''
    },
    'bank-success': {
      audioKey: 'step-bill-success',
      target_id: null,
      spoken_arabic:
        'تسلم إيدك! الفاتورة اتدفعت بنجاح والوصل طلع قدامك. لو حابب ترجع، دوس على العودة للرئيسية.',
      is_scam_risk: false,
      scam_reason: ''
    },

    'google-name': {
      audioKey: 'step-google-1',
      target_id: 'input-google-name',
      spoken_arabic:
        'يلا نعمل حساب جوجل سوا بكل سهولة. اكتب اسمك الأول واسم العائلة في الخانة اللي منوّرة دي.',
      is_scam_risk: false,
      scam_reason: ''
    },
    'google-name-ready': {
      audioKey: 'step-google-2',
      target_id: 'btn-google-name-next',
      spoken_arabic: 'زي الفل! دوس دلوقتي على زرار "التالي" الأزرق عشان نكمل.',
      is_scam_risk: false,
      scam_reason: ''
    },
    'google-email': {
      audioKey: 'step-google-3',
      target_id: 'input-google-email',
      spoken_arabic:
        'الخطوة دي بنختار فيها عنوان الإيميل بتاعك. اكتب الإيميل أو دوس على الاقتراح الجاهز.',
      is_scam_risk: false,
      scam_reason: ''
    },
    'google-email-ready': {
      audioKey: 'step-google-4',
      target_id: 'btn-google-email-next',
      spoken_arabic: 'تمام جداً! دوس على "التالي" عشان نروح لخطوة كلمة السر.',
      is_scam_risk: false,
      scam_reason: ''
    },
    'google-password': {
      audioKey: 'step-google-5',
      target_id: 'input-google-password',
      spoken_arabic:
        'اكتب كلمة سر قوية لنفسك هنا، واطمّن ورّيني مش بيحفظ كلمة السر بتاعتك خالص.',
      is_scam_risk: false,
      scam_reason: ''
    },
    'google-password-ready': {
      audioKey: 'step-google-6',
      target_id: 'btn-google-create',
      spoken_arabic:
        'عاش! فاضل آخر خطوة، دوس على "تأكيد وإنشاء الحساب" ومبروك مقدماً.',
      is_scam_risk: false,
      scam_reason: ''
    },
    'google-success': {
      audioKey: 'step-google-success',
      target_id: null,
      spoken_arabic:
        'ألف مبروك! تم إنشاء حساب جوجل بنجاح وأمان تام. تقدر تستخدمه دلوقتي في أي وقت.',
      is_scam_risk: false,
      scam_reason: ''
    },

    'scam-chat': {
      audioKey: 'step-scam',
      target_id: 'scam-suspicious-link',
      spoken_arabic:
        '⚠️ حاسب! دي رسالة نصب واحتيال! مفيش أي بنك بيبعت جوائز 50 ألف جنيه على روابط غريبة. ما تضغطش على الرابط ده أبداً!',
      is_scam_risk: true,
      scam_reason:
        'الرابط ينتهي بنطاق مشبوه (.xyz) ويطلب بيانات البطاقة البنكية لسرقة حسابك. انزل ودوس "حظر المرسل وحذف الرسالة".'
    },
    'scam-safe': {
      audioKey: 'step-scam-safe',
      target_id: null,
      spoken_arabic:
        'برافو عليك! حظرت الرقم الوهمي وحميت بياناتك من النصب. أنا دايماً موجود أحميك.',
      is_scam_risk: false,
      scam_reason: ''
    }
  };

  /* ========================================================================
     4. GEMINI AI ENGINE (HEADER-ONLY AUTH, STRICT EGYPTIAN ARABIC JSON)
     ======================================================================== */
  const GeminiEngine = {
    getApiKey() {
      try {
        return (localStorage.getItem(STORAGE_KEY_API) || '').trim();
      } catch (_) {
        return '';
      }
    },

    saveApiKey(key) {
      try {
        if (key && key.trim()) {
          localStorage.setItem(STORAGE_KEY_API, key.trim());
        } else {
          localStorage.removeItem(STORAGE_KEY_API);
        }
      } catch (_) {
        // Ignore storage restriction
      }
    },

    buildScreenContext(activeScreenEl) {
      if (!activeScreenEl) return { screen_id: '', elements: [], visible_messages: [] };

      const elements = Array.from(activeScreenEl.querySelectorAll('[data-ui-id]')).map((el) => {
        const isInput = el.tagName === 'INPUT';
        const isPassword = isInput && el.type === 'password';
        return {
          target_id: el.getAttribute('data-ui-id'),
          label: el.getAttribute('data-ui-label') || el.textContent.trim(),
          type: isInput ? 'input' : 'button',
          // Never expose passwords or private input content
          has_value: isInput ? el.value.trim().length > 0 : undefined,
          masked: isPassword ? true : undefined
        };
      });

      const visibleMessages = Array.from(
        activeScreenEl.querySelectorAll('.wa-bubble-incoming p, .wa-suspicious-link')
      ).map((el) => el.textContent.trim());

      return {
        screen_id: activeScreenEl.getAttribute('data-screen-id') || '',
        elements,
        visible_messages: visibleMessages
      };
    },

    async analyze({ apiKey, userQuery, activeAppId, activeScreenEl }) {
      const screenContext = this.buildScreenContext(activeScreenEl);
      const validIds = new Set(screenContext.elements.map((e) => e.target_id));

      const systemPrompt = [
        'أنت "ورّيني" (Warreeny)، مساعد شاشة ذكي بالعامية المصرية الدافئة والمحترمة لمساعدة كبار السن والأهالي وحمايتهم من النصب.',
        'قم بتحليل الشاشة الحالية وطلب المستخدم، ثم رد فقط بصيغة JSON صالحة دون أي نص خارج JSON.',
        'الحقول المطلوبة بالضبط:',
        '{',
        '  "target_id": "معرّف العنصر من القائمة المتاحة أو null إذا انتهت المهمة",',
        '  "spoken_arabic": "جملة قصيرة واضحة ودودة بالعامية المصرية تشرح للمستخدم الخطوة التالية",',
        '  "is_scam_risk": true أو false,',
        '  "scam_reason": "سبب التحذير بالعامية المصرية إذا كانت رسالة نصب، أو نص فارغ"',
        '}',
        'قواعد صارمة:',
        '- استخدم target_id من عناصر الشاشة المتاحة فقط.',
        '- إذا كانت الشاشة تحتوي رسالة جائزة وهمية أو رابط مشبوه مثل nile-prize أو .xyz، اجعل is_scam_risk = true وحذّر المستخدم فوراً.'
      ].join('\n');

      const userPayload = JSON.stringify({
        active_app: activeAppId,
        user_goal: userQuery || 'ساعدني في الخطوة التالية على هذه الشاشة',
        screen: screenContext
      });

      const response = await fetch(GEMINI_TEXT_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey.trim()
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }]
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: userPayload }]
            }
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Gemini HTTP ${response.status}`);
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);

      const safeTargetId =
        parsed.target_id && validIds.has(parsed.target_id) ? parsed.target_id : null;

      return {
        target_id: safeTargetId,
        spoken_arabic: String(parsed.spoken_arabic || '').trim(),
        is_scam_risk: Boolean(parsed.is_scam_risk),
        scam_reason: String(parsed.scam_reason || '').trim()
      };
    }
  };

  /* ========================================================================
     5. SPOTLIGHT & SPEECH CARD ENGINE
     ======================================================================== */
  const SpotlightEngine = {
    dom: {},
    currentTargetEl: null,

    init(domRefs) {
      this.dom = domRefs;
      window.addEventListener('resize', () => this.reposition());
      this.dom.phoneScreen.addEventListener(
        'scroll',
        () => this.reposition(),
        true
      );
    },

    clear() {
      this.currentTargetEl = null;
      this.dom.spotlightLayer.hidden = true;
      this.dom.spotlightLayer.classList.remove('is-scam');
      this.dom.copilotSpeechCard.hidden = true;
      this.dom.copilotSpeechCard.classList.remove('is-scam', 'is-top');
      this.dom.copilotScamReason.hidden = true;
      if (this.dom.recognizedTextPill) {
        this.dom.recognizedTextPill.hidden = true;
        this.dom.recognizedTextPill.textContent = '';
      }
      if (this.dom.inlineFallbackForm) {
        this.dom.inlineFallbackForm.hidden = true;
      }
      AudioEngine.stop();
    },

    showListening(message, { showFallbackInput = false } = {}) {
      const {
        spotlightLayer,
        copilotSpeechCard,
        copilotTitle,
        copilotSpokenText,
        copilotScamReason,
        recognizedTextPill,
        inlineFallbackForm
      } = this.dom;

      this.currentTargetEl = null;
      spotlightLayer.hidden = true;
      spotlightLayer.classList.remove('is-scam');
      copilotSpeechCard.classList.remove('is-scam', 'is-top');
      copilotTitle.textContent = 'ورّيني بيسمعك';
      copilotSpokenText.textContent = message;
      copilotScamReason.hidden = true;
      if (recognizedTextPill) {
        recognizedTextPill.hidden = true;
        recognizedTextPill.textContent = '';
      }
      if (inlineFallbackForm) {
        inlineFallbackForm.hidden = !showFallbackInput;
      }
      copilotSpeechCard.hidden = false;
    },

    showStep({
      targetId,
      spokenArabic,
      isScamRisk,
      scamReason,
      recognizedText,
      audioKey,
      activeScreenEl
    }) {
      const {
        spotlightLayer,
        spotlightCutout,
        pointingHand,
        copilotSpeechCard,
        copilotTitle,
        copilotSpokenText,
        copilotScamReason,
        recognizedTextPill,
        inlineFallbackForm
      } = this.dom;

      // Locate target element inside the currently active screen
      const targetEl =
        targetId && activeScreenEl
          ? activeScreenEl.querySelector(`[data-ui-id="${targetId}"]`)
          : null;

      this.currentTargetEl = targetEl;

      // Update Compact Floating Bar Content
      copilotTitle.textContent = isScamRisk ? 'تحذير نصب ⚠️' : 'ورّيني';
      copilotSpokenText.textContent = spokenArabic;

      if (recognizedTextPill) {
        if (recognizedText) {
          recognizedTextPill.textContent = recognizedText;
          recognizedTextPill.hidden = false;
        } else {
          recognizedTextPill.textContent = '';
          recognizedTextPill.hidden = true;
        }
      }

      if (inlineFallbackForm) {
        inlineFallbackForm.hidden = true;
      }

      if (isScamRisk && scamReason) {
        copilotScamReason.textContent = scamReason;
        copilotScamReason.hidden = false;
      } else {
        copilotScamReason.textContent = '';
        copilotScamReason.hidden = true;
      }

      copilotSpeechCard.classList.toggle('is-scam', Boolean(isScamRisk));
      spotlightLayer.classList.toggle('is-scam', Boolean(isScamRisk));
      copilotSpeechCard.hidden = false;

      if (targetEl) {
        targetEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        spotlightLayer.hidden = false;
        requestAnimationFrame(() => this.reposition());
      } else {
        spotlightLayer.hidden = true;
        copilotSpeechCard.classList.remove('is-top');
        spotlightCutout.style.width = '0px';
        spotlightCutout.style.height = '0px';
        pointingHand.style.opacity = '0';
      }

      // Play local MP3 file if mapped for this step, otherwise show silent wave
      AudioEngine.play(audioKey);
    },

    reposition() {
      const targetEl = this.currentTargetEl;
      if (!targetEl || this.dom.spotlightLayer.hidden) return;

      const screenRect = this.dom.phoneScreen.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();

      if (targetRect.width === 0 || targetRect.height === 0) return;

      const pad = 6;
      const top = targetRect.top - screenRect.top - pad;
      const left = targetRect.left - screenRect.left - pad;
      const width = targetRect.width + pad * 2;
      const height = targetRect.height + pad * 2;

      const cutout = this.dom.spotlightCutout;
      cutout.style.top = `${top}px`;
      cutout.style.left = `${left}px`;
      cutout.style.width = `${width}px`;
      cutout.style.height = `${height}px`;

      // Position pointing hand below or above target cleanly
      const hand = this.dom.pointingHand;
      hand.style.opacity = '1';
      hand.style.left = `${left + width / 2}px`;

      const isTargetInLowerHalf = top + height > screenRect.height * 0.48;
      if (isTargetInLowerHalf) {
        hand.textContent = '👇';
        hand.style.top = `${Math.max(8, top - 36)}px`;
        this.dom.copilotSpeechCard.classList.add('is-top');
      } else {
        hand.textContent = '👆';
        hand.style.top = `${Math.min(screenRect.height - 44, top + height + 8)}px`;
        this.dom.copilotSpeechCard.classList.remove('is-top');
      }
    }
  };

  /* ========================================================================
     6. MAIN APPLICATION CONTROLLER
     ======================================================================== */
  const App = {
    state: {
      activeView: 'landing',
      billingMode: 'monthly',
      selectedPlan: 'family',
      activeApp: 'bank',
      activeScreen: {
        bank: 'bank-home',
        google: 'google-name',
        scam: 'scam-chat'
      },
      activeGoalQuery: '',
      lastRecognizedText: '',
      lastStepPayload: null,
      isLoadingGemini: false,
      isListening: false,
      recognition: null
    },

    init() {
      this.cacheDOM();
      this.bindViewNavigation();
      this.bindHeroCarousel();
      this.bindPricingAndModals();
      this.bindPrototypeControls();
      this.bindMiniApps();

      SpotlightEngine.init({
        phoneScreen: this.dom.phoneScreen,
        spotlightLayer: this.dom.spotlightLayer,
        spotlightCutout: this.dom.spotlightCutout,
        pointingHand: this.dom.pointingHand,
        copilotSpeechCard: this.dom.copilotSpeechCard,
        copilotTitle: this.dom.copilotTitle,
        copilotSpokenText: this.dom.copilotSpokenText,
        copilotScamReason: this.dom.copilotScamReason,
        recognizedTextPill: this.dom.recognizedTextPill,
        inlineFallbackForm: this.dom.inlineFallbackForm
      });
    },

    cacheDOM() {
      this.dom = {
        tabPrototype: document.getElementById('tabPrototype'),
        brandHomeLink: document.getElementById('brandHomeLink'),
        backToLandingBtn: document.getElementById('backToLandingBtn'),
        viewLanding: document.getElementById('viewLanding'),
        viewPrototype: document.getElementById('viewPrototype'),
        navDownloadBtn: document.getElementById('navDownloadBtn'),
        heroDownloadBtn: document.getElementById('heroDownloadBtn'),
        heroStartDemoBtn: document.getElementById('heroStartDemoBtn'),
        footerDemoBtn: document.getElementById('footerDemoBtn'),

        heroPhoneViewport: document.getElementById('heroPhoneViewport'),
        heroSlideTitle: document.getElementById('heroSlideTitle'),
        heroPrevSlide: document.getElementById('heroPrevSlide'),
        heroNextSlide: document.getElementById('heroNextSlide'),
        heroSlides: document.querySelectorAll('.hero-slide'),
        heroDots: document.querySelectorAll('.carousel-dot'),

        billingBtns: document.querySelectorAll('.billing-btn'),
        individualPriceAmount: document.getElementById('individualPriceAmount'),
        individualPricePeriod: document.getElementById('individualPricePeriod'),
        familyPriceAmount: document.getElementById('familyPriceAmount'),
        familyPricePeriod: document.getElementById('familyPricePeriod'),
        subscribeBtns: document.querySelectorAll('[data-subscribe-plan]'),

        downloadModal: document.getElementById('downloadModal'),
        downloadSignupForm: document.getElementById('downloadSignupForm'),
        downloadContactInput: document.getElementById('downloadContactInput'),
        downloadSuccessMsg: document.getElementById('downloadSuccessMsg'),
        modalLaunchDemoBtn: document.getElementById('modalLaunchDemoBtn'),

        subscribeModal: document.getElementById('subscribeModal'),
        modalPlanName: document.getElementById('modalPlanName'),
        modalPlanCycle: document.getElementById('modalPlanCycle'),
        modalPlanPrice: document.getElementById('modalPlanPrice'),
        paymentMethodBtns: document.querySelectorAll('.payment-method-btn'),
        paymentAccountInput: document.getElementById('paymentAccountInput'),
        subscribeForm: document.getElementById('subscribeForm'),
        subscribeSuccessMsg: document.getElementById('subscribeSuccessMsg'),

        miniappChips: document.querySelectorAll('.miniapp-chip'),
        warreenyFab: document.getElementById('warreenyFab'),

        phoneScreen: document.getElementById('phoneScreen'),
        spotlightLayer: document.getElementById('spotlightLayer'),
        spotlightCutout: document.getElementById('spotlightCutout'),
        pointingHand: document.getElementById('pointingHand'),
        copilotSpeechCard: document.getElementById('copilotSpeechCard'),
        copilotTitle: document.getElementById('copilotTitle'),
        copilotSpokenText: document.getElementById('copilotSpokenText'),
        copilotScamReason: document.getElementById('copilotScamReason'),
        recognizedTextPill: document.getElementById('recognizedTextPill'),
        inlineFallbackForm: document.getElementById('inlineFallbackForm'),
        inlineQueryInput: document.getElementById('inlineQueryInput'),
        closeCopilotCardBtn: document.getElementById('closeCopilotCardBtn'),
        cardReplayBtn: document.getElementById('cardReplayBtn'),

        // Mini-app inputs & helpers
        meterNumberInput: document.getElementById('meterNumberInput'),
        autofillMeterBtn: document.getElementById('autofillMeterBtn'),
        receiptMeterValue: document.getElementById('receiptMeterValue'),

        googleNameInput: document.getElementById('googleNameInput'),
        autofillGoogleNameBtn: document.getElementById('autofillGoogleNameBtn'),
        googleEmailInput: document.getElementById('googleEmailInput'),
        autofillGoogleEmailBtn: document.getElementById('autofillGoogleEmailBtn'),
        googlePasswordInput: document.getElementById('googlePasswordInput'),
        autofillGooglePassBtn: document.getElementById('autofillGooglePassBtn'),
        googleWelcomeName: document.getElementById('googleWelcomeName'),
        googleCreatedEmail: document.getElementById('googleCreatedEmail')
      };
    },

    bindViewNavigation() {
      const switchView = (targetView, initialApp) => {
        this.state.activeView = targetView;
        const isProto = targetView === 'prototype';

        document.body.classList.toggle('is-prototype-mode', isProto);
        this.dom.viewLanding.classList.toggle('is-active', !isProto);
        this.dom.viewPrototype.classList.toggle('is-active', isProto);

        window.scrollTo({ top: 0, behavior: 'smooth' });

        if (isProto) {
          const appToOpen = initialApp || this.state.activeApp || 'bank';
          this.switchMiniApp(appToOpen, { triggerCopilot: false });
          SpotlightEngine.clear();
        } else {
          this.stopVoiceRecognition();
          SpotlightEngine.clear();
        }
      };

      this.switchView = switchView;

      if (this.dom.tabPrototype) {
        this.dom.tabPrototype.addEventListener('click', () => switchView('prototype', 'bank'));
      }
      if (this.dom.backToLandingBtn) {
        this.dom.backToLandingBtn.addEventListener('click', () => switchView('landing'));
      }
      if (this.dom.brandHomeLink) {
        this.dom.brandHomeLink.addEventListener('click', (e) => {
          if (this.state.activeView === 'prototype') {
            e.preventDefault();
            switchView('landing');
          }
        });
      }
      if (this.dom.heroStartDemoBtn) {
        this.dom.heroStartDemoBtn.addEventListener('click', () =>
          switchView('prototype', 'bank')
        );
      }
      if (this.dom.footerDemoBtn) {
        this.dom.footerDemoBtn.addEventListener('click', () =>
          switchView('prototype', 'bank')
        );
      }
    },

    bindHeroCarousel() {
      const slides = this.dom.heroSlides;
      const dots = this.dom.heroDots;
      const viewport = this.dom.heroPhoneViewport;
      if (!slides || slides.length === 0) return;

      let activeIndex = 0;
      const total = slides.length;

      const goToSlide = (nextIdx) => {
        activeIndex = ((nextIdx % total) + total) % total;
        slides.forEach((slide, idx) => {
          slide.classList.toggle('is-active', idx === activeIndex);
        });
        dots.forEach((dot, idx) => {
          dot.classList.toggle('is-active', idx === activeIndex);
        });
        const title = slides[activeIndex].getAttribute('data-slide-title') || '';
        if (this.dom.heroSlideTitle) {
          this.dom.heroSlideTitle.textContent = title;
        }
      };

      if (this.dom.heroPrevSlide) {
        this.dom.heroPrevSlide.addEventListener('click', () => goToSlide(activeIndex - 1));
      }
      if (this.dom.heroNextSlide) {
        this.dom.heroNextSlide.addEventListener('click', () => goToSlide(activeIndex + 1));
      }

      dots.forEach((dot) => {
        dot.addEventListener('click', () => {
          const idx = Number(dot.getAttribute('data-slide-dot') || 0);
          goToSlide(idx);
        });
      });

      // Swipe support (touch + mouse drag) inside RTL phone mockup
      if (viewport) {
        let startX = null;

        viewport.addEventListener('pointerdown', (e) => {
          startX = e.clientX;
        });

        viewport.addEventListener('pointerup', (e) => {
          if (startX === null) return;
          const diffX = e.clientX - startX;
          startX = null;
          if (Math.abs(diffX) < 32) return;
          // In RTL: swiping right advances to next, swiping left goes to previous
          if (diffX > 0) {
            goToSlide(activeIndex + 1);
          } else {
            goToSlide(activeIndex - 1);
          }
        });

        viewport.addEventListener('pointercancel', () => {
          startX = null;
        });
      }
    },

    bindPricingAndModals() {
      const PLANS = {
        individual: {
          name: 'باقة الفرد',
          monthly: { amount: '50 ج.م', period: '/ شهرياً' },
          yearly: { amount: '480 ج.م', period: '/ سنوياً' }
        },
        family: {
          name: 'باقة العيلة',
          monthly: { amount: '150 ج.م', period: '/ شهرياً' },
          yearly: { amount: '1,440 ج.م', period: '/ سنوياً' }
        }
      };

      const renderPrices = () => {
        const mode = this.state.billingMode;
        this.dom.billingBtns.forEach((btn) => {
          btn.classList.toggle('is-active', btn.getAttribute('data-billing') === mode);
        });
        if (this.dom.individualPriceAmount) {
          this.dom.individualPriceAmount.textContent = PLANS.individual[mode].amount;
          this.dom.individualPricePeriod.textContent = PLANS.individual[mode].period;
        }
        if (this.dom.familyPriceAmount) {
          this.dom.familyPriceAmount.textContent = PLANS.family[mode].amount;
          this.dom.familyPricePeriod.textContent = PLANS.family[mode].period;
        }
      };

      this.dom.billingBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.state.billingMode = btn.getAttribute('data-billing') || 'monthly';
          renderPrices();
        });
      });

      const openModal = (modalEl) => {
        if (!modalEl) return;
        modalEl.hidden = false;
      };

      const closeModal = (modalEl) => {
        if (!modalEl) return;
        modalEl.hidden = true;
      };

      document.querySelectorAll('[data-close-modal]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetId = btn.getAttribute('data-close-modal');
          closeModal(document.getElementById(targetId));
        });
      });

      [this.dom.downloadModal, this.dom.subscribeModal].forEach((backdrop) => {
        if (!backdrop) return;
        backdrop.addEventListener('click', (e) => {
          if (e.target === backdrop) closeModal(backdrop);
        });
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          closeModal(this.dom.downloadModal);
          closeModal(this.dom.subscribeModal);
        }
      });

      // Android Download Modal triggers
      [this.dom.navDownloadBtn, this.dom.heroDownloadBtn].forEach((btn) => {
        if (!btn) return;
        btn.addEventListener('click', () => {
          if (this.dom.downloadSuccessMsg) this.dom.downloadSuccessMsg.hidden = true;
          openModal(this.dom.downloadModal);
        });
      });

      if (this.dom.downloadSignupForm) {
        this.dom.downloadSignupForm.addEventListener('submit', (e) => {
          e.preventDefault();
          if (this.dom.downloadSuccessMsg) this.dom.downloadSuccessMsg.hidden = false;
          if (this.dom.downloadContactInput) this.dom.downloadContactInput.value = '';
        });
      }

      if (this.dom.modalLaunchDemoBtn) {
        this.dom.modalLaunchDemoBtn.addEventListener('click', () => {
          closeModal(this.dom.downloadModal);
          if (this.switchView) this.switchView('prototype', 'bank');
        });
      }

      // Subscription Modal triggers
      this.dom.subscribeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const planKey = btn.getAttribute('data-subscribe-plan') || 'family';
          this.state.selectedPlan = planKey;
          const plan = PLANS[planKey] || PLANS.family;
          const cycleData = plan[this.state.billingMode];

          if (this.dom.modalPlanName) this.dom.modalPlanName.textContent = plan.name;
          if (this.dom.modalPlanCycle) {
            this.dom.modalPlanCycle.textContent =
              this.state.billingMode === 'yearly' ? 'اشتراك سنوي (وفّر 20%)' : 'اشتراك شهري';
          }
          if (this.dom.modalPlanPrice) {
            this.dom.modalPlanPrice.textContent = `${cycleData.amount} ${cycleData.period}`;
          }
          if (this.dom.subscribeSuccessMsg) this.dom.subscribeSuccessMsg.hidden = true;
          openModal(this.dom.subscribeModal);
        });
      });

      const methodPlaceholders = {
        vodafone: 'رقم محفظة فودافون كاش (010...)',
        instapay: 'عنوان إنستاباي (name@instapay) أو رقم الموبايل',
        card: 'رقم البطاقة البنكية (مثال: •••• 4821)'
      };

      this.dom.paymentMethodBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const method = btn.getAttribute('data-pay-method') || 'vodafone';
          this.dom.paymentMethodBtns.forEach((b) => b.classList.remove('is-selected'));
          btn.classList.add('is-selected');
          if (this.dom.paymentAccountInput) {
            this.dom.paymentAccountInput.placeholder =
              methodPlaceholders[method] || methodPlaceholders.vodafone;
          }
        });
      });

      if (this.dom.subscribeForm) {
        this.dom.subscribeForm.addEventListener('submit', (e) => {
          e.preventDefault();
          if (this.dom.subscribeSuccessMsg) this.dom.subscribeSuccessMsg.hidden = false;
          if (this.dom.paymentAccountInput) this.dom.paymentAccountInput.value = '';
        });
      }
    },

    bindPrototypeControls() {
      this.dom.miniappChips.forEach((chip) => {
        chip.addEventListener('click', () => {
          const appId = chip.getAttribute('data-app');
          this.state.activeGoalQuery = '';
          this.state.lastRecognizedText = '';
          this.stopVoiceRecognition();
          this.resetMiniApp(appId);
          this.switchMiniApp(appId, { triggerCopilot: false });
          SpotlightEngine.clear();
        });
      });

      this.bindVoiceRecognition();

      this.dom.inlineFallbackForm.addEventListener('submit', (e) => {
        e.preventDefault();
        AudioEngine.unlock();
        const query = this.dom.inlineQueryInput.value.trim();
        if (!query) return;
        this.state.lastRecognizedText = query;
        this.handleUserQuery(query);
      });

      this.dom.cardReplayBtn.addEventListener('click', () => {
        AudioEngine.unlock();
        if (this.state.lastStepPayload) {
          SpotlightEngine.showStep(this.state.lastStepPayload);
        }
      });

      this.dom.closeCopilotCardBtn.addEventListener('click', () => {
        this.stopVoiceRecognition();
        SpotlightEngine.clear();
      });
    },

    stopVoiceRecognition() {
      this.state.isListening = false;
      if (this.dom.warreenyFab) {
        this.dom.warreenyFab.classList.remove('is-listening');
      }
      if (this.state.recognition) {
        try {
          this.state.recognition.stop();
        } catch (_) {
          // Ignore stop error
        }
        this.state.recognition = null;
      }
    },

    bindMiniApps() {
      // Bank Back buttons
      document.querySelectorAll('[data-nav-back]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetScreen = btn.getAttribute('data-nav-back');
          this.navigateScreen(this.state.activeApp, targetScreen, { triggerStep: targetScreen });
        });
      });

      // --- MINI-APP 1: NILE BANK ---
      ['btn-transfer', 'btn-water-bill', 'btn-cards'].forEach((id) => {
        const el = document.querySelector(`[data-ui-id="${id}"]`);
        if (el) {
          el.addEventListener('click', () => {
            this.triggerCopilotForState('bank-home');
          });
        }
      });

      document
        .querySelector('[data-ui-id="btn-pay-electricity"]')
        .addEventListener('click', () => {
          this.navigateScreen('bank', 'bank-bill', { triggerStep: 'bank-bill' });
        });

      const advanceFromMeterIfReady = () => {
        const val = this.dom.meterNumberInput.value.trim();
        if (val.length >= 3 && this.state.activeScreen.bank === 'bank-bill') {
          this.dom.receiptMeterValue.textContent = val;
          this.triggerCopilotForState('bank-bill-ready');
        }
      };

      this.dom.meterNumberInput.addEventListener('input', advanceFromMeterIfReady);
      this.dom.autofillMeterBtn.addEventListener('click', () => {
        this.dom.meterNumberInput.value = '40291844';
        advanceFromMeterIfReady();
      });

      document
        .querySelector('[data-ui-id="btn-confirm-pay"]')
        .addEventListener('click', () => {
          const val = this.dom.meterNumberInput.value.trim() || '40291844';
          this.dom.receiptMeterValue.textContent = val;
          this.navigateScreen('bank', 'bank-success', { triggerStep: 'bank-success' });
        });

      document
        .querySelector('[data-ui-id="btn-bank-done"]')
        .addEventListener('click', () => {
          this.resetMiniApp('bank');
          this.navigateScreen('bank', 'bank-home', { triggerStep: null });
          SpotlightEngine.clear();
        });

      // --- MINI-APP 2: GOOGLE ACCOUNT ---
      const advanceGoogleName = () => {
        if (
          this.dom.googleNameInput.value.trim().length >= 2 &&
          this.state.activeScreen.google === 'google-name'
        ) {
          this.triggerCopilotForState('google-name-ready');
        }
      };

      this.dom.googleNameInput.addEventListener('input', advanceGoogleName);
      this.dom.autofillGoogleNameBtn.addEventListener('click', () => {
        this.dom.googleNameInput.value = 'سعاد إبراهيم';
        advanceGoogleName();
      });

      document
        .querySelector('[data-ui-id="btn-google-name-next"]')
        .addEventListener('click', () => {
          if (!this.dom.googleNameInput.value.trim()) {
            this.dom.googleNameInput.value = 'سعاد إبراهيم';
          }
          this.navigateScreen('google', 'google-email', { triggerStep: 'google-email' });
        });

      const advanceGoogleEmail = () => {
        if (
          this.dom.googleEmailInput.value.trim().length >= 4 &&
          this.state.activeScreen.google === 'google-email'
        ) {
          this.triggerCopilotForState('google-email-ready');
        }
      };

      this.dom.googleEmailInput.addEventListener('input', advanceGoogleEmail);
      this.dom.autofillGoogleEmailBtn.addEventListener('click', () => {
        this.dom.googleEmailInput.value = 'soaad.ibrahim@gmail.com';
        advanceGoogleEmail();
      });

      document
        .querySelector('[data-ui-id="btn-google-email-next"]')
        .addEventListener('click', () => {
          if (!this.dom.googleEmailInput.value.trim()) {
            this.dom.googleEmailInput.value = 'soaad.ibrahim@gmail.com';
          }
          this.navigateScreen('google', 'google-password', { triggerStep: 'google-password' });
        });

      const advanceGooglePass = () => {
        if (
          this.dom.googlePasswordInput.value.trim().length >= 4 &&
          this.state.activeScreen.google === 'google-password'
        ) {
          this.triggerCopilotForState('google-password-ready');
        }
      };

      this.dom.googlePasswordInput.addEventListener('input', advanceGooglePass);
      this.dom.autofillGooglePassBtn.addEventListener('click', () => {
        this.dom.googlePasswordInput.value = 'Warreeny@2026';
        advanceGooglePass();
      });

      document
        .querySelector('[data-ui-id="btn-google-create"]')
        .addEventListener('click', () => {
          const name = this.dom.googleNameInput.value.trim() || 'سعاد إبراهيم';
          const email = this.dom.googleEmailInput.value.trim() || 'soaad.ibrahim@gmail.com';
          this.dom.googleWelcomeName.textContent = name;
          this.dom.googleCreatedEmail.textContent = email;
          this.navigateScreen('google', 'google-success', { triggerStep: 'google-success' });
        });

      document
        .querySelector('[data-ui-id="btn-google-done"]')
        .addEventListener('click', () => {
          this.resetMiniApp('google');
          this.navigateScreen('google', 'google-name', { triggerStep: 'google-name' });
        });

      // --- MINI-APP 3: SCAM INSPECTOR ---
      document
        .querySelector('[data-ui-id="scam-suspicious-link"]')
        .addEventListener('click', () => {
          // Intercept dangerous link tap & reinforce warning
          this.triggerCopilotForState('scam-chat');
        });

      document
        .querySelector('[data-ui-id="btn-block-scam"]')
        .addEventListener('click', () => {
          this.navigateScreen('scam', 'scam-safe', { triggerStep: 'scam-safe' });
        });

      document
        .querySelector('[data-ui-id="btn-scam-reset"]')
        .addEventListener('click', () => {
          this.navigateScreen('scam', 'scam-chat', { triggerStep: 'scam-chat' });
        });
    },

    switchMiniApp(appId, { triggerCopilot = true } = {}) {
      this.state.activeApp = appId;

      this.dom.miniappChips.forEach((chip) => {
        chip.classList.toggle('is-active', chip.getAttribute('data-app') === appId);
      });

      document.querySelectorAll('.mini-app').forEach((appEl) => {
        appEl.classList.toggle('is-active', appEl.getAttribute('data-app-id') === appId);
      });

      const currentScreenId = this.state.activeScreen[appId];
      this.navigateScreen(appId, currentScreenId, {
        triggerStep: triggerCopilot ? currentScreenId : null
      });
    },

    navigateScreen(appId, screenId, { triggerStep = null } = {}) {
      this.state.activeScreen[appId] = screenId;

      const appEl = document.getElementById(`app-${appId}`);
      if (!appEl) return;

      appEl.querySelectorAll('.app-screen').forEach((scr) => {
        scr.classList.toggle('is-active', scr.getAttribute('data-screen-id') === screenId);
      });

      if (triggerStep) {
        this.triggerCopilotForState(triggerStep);
      }
    },

    resetMiniApp(appId) {
      if (appId === 'bank') {
        this.dom.meterNumberInput.value = '';
        this.state.activeScreen.bank = 'bank-home';
      } else if (appId === 'google') {
        this.dom.googleNameInput.value = '';
        this.dom.googleEmailInput.value = '';
        this.dom.googlePasswordInput.value = '';
        this.state.activeScreen.google = 'google-name';
      } else if (appId === 'scam') {
        this.state.activeScreen.scam = 'scam-chat';
      }
    },

    getActiveScreenElement() {
      const appEl = document.getElementById(`app-${this.state.activeApp}`);
      return appEl ? appEl.querySelector('.app-screen.is-active') : null;
    },

    bindVoiceRecognition() {
      const fab = this.dom.warreenyFab;
      if (!fab) return;

      const setFabListening = (listening) => {
        this.state.isListening = listening;
        fab.classList.toggle('is-listening', listening);
      };

      fab.addEventListener('click', () => {
        AudioEngine.stop();
        AudioEngine.unlock();

        if (this.state.isListening) {
          this.stopVoiceRecognition();
          SpotlightEngine.clear();
          return;
        }

        const SpeechRecognition =
          window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!SpeechRecognition) {
          SpotlightEngine.showListening(
            'التعرف الصوتي متاح في Chrome وEdge — اكتب طلبك هنا:',
            { showFallbackInput: true }
          );
          if (this.dom.inlineQueryInput) this.dom.inlineQueryInput.focus();
          return;
        }

        const recognition = new SpeechRecognition();
        recognition.lang = 'ar-EG';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        this.state.recognition = recognition;

        setFabListening(true);
        SpotlightEngine.showListening(
          'بسمعك دلوقتي... قول مثلاً: "عايز ادفع فاتورة الكهرباء"'
        );

        recognition.onresult = (event) => {
          const transcript = event?.results?.[0]?.[0]?.transcript?.trim() || '';
          setFabListening(false);
          this.state.recognition = null;

          if (transcript) {
            this.state.lastRecognizedText = transcript;
            this.handleUserQuery(transcript);
          } else {
            SpotlightEngine.showListening('ما سمعتش كلام واضح، دوس 🎙️ وجرّب تاني.');
          }
        };

        recognition.onerror = (event) => {
          setFabListening(false);
          this.state.recognition = null;
          const needsFallback = event?.error === 'not-allowed';
          SpotlightEngine.showListening(
            needsFallback
              ? 'اسمح بالميكروفون أو اكتب طلبك هنا:'
              : 'ما قدرتش أسمع الصوت، جرّب تضغط 🎙️ تاني أو اكتب طلبك:',
            { showFallbackInput: true }
          );
        };

        recognition.onend = () => {
          if (this.state.isListening) {
            setFabListening(false);
            this.state.recognition = null;
          }
        };

        try {
          recognition.start();
        } catch (_) {
          setFabListening(false);
          this.state.recognition = null;
          SpotlightEngine.showListening('اكتب طلبك هنا لبدء المساعدة:', {
            showFallbackInput: true
          });
        }
      });
    },

    async handleUserQuery(query) {
      this.state.activeGoalQuery = query;

      // Flexible Egyptian Arabic intent routing (normalizes أ/إ/آ -> ا and ة -> ه)
      const normalized = normalizeArabic(query);
      if (/ترحيب|اهلا|مرحبا|مقدمه/.test(normalized) && !/كهربا|جوجل|نصب/.test(normalized)) {
        this.triggerCopilotForState('welcome', query);
        return;
      }
      if (
        /كهربا|فاتور|ادفع|دفع|بنك|عداد/.test(normalized) &&
        !/جوجل|ايميل|بريد/.test(normalized)
      ) {
        if (this.state.activeApp !== 'bank' || this.state.activeScreen.bank === 'bank-success') {
          this.resetMiniApp('bank');
          this.switchMiniApp('bank', { triggerCopilot: false });
        }
      } else if (/جوجل|google|ايميل|بريد|حساب جديد/.test(normalized)) {
        if (this.state.activeApp !== 'google' || this.state.activeScreen.google === 'google-success') {
          this.resetMiniApp('google');
          this.switchMiniApp('google', { triggerCopilot: false });
        }
      } else if (/نصب|احتيال|واتساب|رساله|جايزه|مبروك|امان|فحص/.test(normalized)) {
        if (this.state.activeApp !== 'scam' || this.state.activeScreen.scam === 'scam-safe') {
          this.resetMiniApp('scam');
          this.switchMiniApp('scam', { triggerCopilot: false });
        }
      }

      const fallbackKey = this.resolveFallbackStateKey();
      this.triggerCopilotForState(fallbackKey, query);
    },

    resolveFallbackStateKey() {
      const appId = this.state.activeApp;
      const scrId = this.state.activeScreen[appId];

      if (scrId === 'bank-bill' && this.dom.meterNumberInput.value.trim().length >= 3) {
        return 'bank-bill-ready';
      }
      if (scrId === 'google-name' && this.dom.googleNameInput.value.trim().length >= 2) {
        return 'google-name-ready';
      }
      if (scrId === 'google-email' && this.dom.googleEmailInput.value.trim().length >= 4) {
        return 'google-email-ready';
      }
      if (scrId === 'google-password' && this.dom.googlePasswordInput.value.trim().length >= 4) {
        return 'google-password-ready';
      }
      return scrId;
    },

    triggerCopilotForState(fallbackStateKey, explicitQuery = '') {
      const activeScreenEl = this.getActiveScreenElement();
      const fallback = SCREEN_STEPS[fallbackStateKey] || SCREEN_STEPS[this.state.activeScreen[this.state.activeApp]];
      if (!fallback) return;

      const apiKey = GeminiEngine.getApiKey();
      const queryToUse = explicitQuery || this.state.activeGoalQuery;

      if (!apiKey) {
        const offlinePayload = {
          targetId: fallback.target_id,
          spokenArabic: fallback.spoken_arabic,
          isScamRisk: fallback.is_scam_risk,
          scamReason: fallback.scam_reason,
          recognizedText: this.state.lastRecognizedText,
          audioKey: fallback.audioKey,
          activeScreenEl
        };
        this.state.lastStepPayload = offlinePayload;
        SpotlightEngine.showStep(offlinePayload);
        return;
      }

      this.setGeminiLoading(true);
      GeminiEngine.analyze({
        apiKey,
        userQuery: queryToUse,
        activeAppId: this.state.activeApp,
        activeScreenEl
      })
        .then((aiResult) => {
          const payload = {
            targetId: aiResult.target_id ?? fallback.target_id,
            spokenArabic: aiResult.spoken_arabic || fallback.spoken_arabic,
            isScamRisk: aiResult.is_scam_risk,
            scamReason: aiResult.scam_reason,
            recognizedText: this.state.lastRecognizedText,
            audioKey: fallback.audioKey,
            activeScreenEl
          };
          this.state.lastStepPayload = payload;
          SpotlightEngine.showStep(payload);
        })
        .catch(() => {
          const offlinePayload = {
            targetId: fallback.target_id,
            spokenArabic: fallback.spoken_arabic,
            isScamRisk: fallback.is_scam_risk,
            scamReason: fallback.scam_reason,
            recognizedText: this.state.lastRecognizedText,
            audioKey: fallback.audioKey,
            activeScreenEl
          };
          this.state.lastStepPayload = offlinePayload;
          SpotlightEngine.showStep(offlinePayload);
        })
        .finally(() => {
          this.setGeminiLoading(false);
        });
    },

    setGeminiLoading(isLoading) {
      this.state.isLoadingGemini = isLoading;
      if (isLoading && this.dom.copilotTitle) {
        this.dom.copilotTitle.textContent = 'ورّيني بيفكر...';
      }
    }
  };

  document.addEventListener('DOMContentLoaded', () => App.init());
})();
