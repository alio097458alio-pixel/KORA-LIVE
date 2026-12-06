/* ==========================================================================
   TAGER PRO - تاجر برو • كود الموقع الرسمي والربط المباشر
   متصل مع قاعدة بيانات Firebase Realtime Database
   يعمل بتوافق كامل مع برامج الكمبيوتر وهواتف الأندرويد
   ========================================================================== */

// 1. إعدادات الاتصال بقاعدة البيانات
const firebaseConfig = {
  apiKey: "AIzaSyBB_yZ_q7UAbM1-uaE-XoAy3g-tuyr14wo",
  authDomain: "ali1-2ac52.firebaseapp.com",
  databaseURL: "https://ali1-2ac52-default-rtdb.firebaseio.com",
  projectId: "ali1-2ac52",
  storageBucket: "ali1-2ac52.appspot.com",
  messagingSenderId: "868134603145",
  appId: "1:868134603145:web:1a636838f18cf01feaf958"
};

let db = null;
let auth = null;
let authError = null;
// Promise يكتمل عندما تصبح جلسة Firebase جاهزة (قبل أي قراءة/كتابة في القاعدة)
let authReady = Promise.resolve(null);

(function initFirebase() {
  if (typeof firebase === "undefined") {
    console.error(
      "TAGER PRO: مكتبات Firebase غير محمّلة. أضف سكربتات firebase-app-compat و firebase-auth-compat و firebase-database-compat في HTML قبل app.js"
    );
    return;
  }

  try {
    if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  } catch (e) {
    console.error("خطأ تهيئة Firebase:", e);
    return;
  }

  // كل خدمة تُهيّأ لوحدها حتى لا يعطّل غياب مكتبة الـ Auth قاعدة البيانات
  try { db = firebase.database(); } catch (e) { console.error("مكتبة firebase-database غير محمّلة:", e); }
  try { auth = firebase.auth(); } catch (e) { console.warn("مكتبة firebase-auth غير محمّلة:", e); }

  if (auth) {
    authReady = (async () => {
      try {
        // ننتظر استعادة أي جلسة محفوظة أولاً، وإن لم توجد ندخل كـ Anonymous
        const existing = await new Promise((resolve) => {
          const unsub = auth.onAuthStateChanged((u) => { unsub(); resolve(u); });
        });
        if (existing) return existing;
        const cred = await auth.signInAnonymously();
        console.log("TAGER PRO: تم الاتصال بالقاعدة وتفعيل الجلسة بنجاح.");
        return cred.user;
      } catch (err) {
        authError = err;
        console.warn("تنبيه اتصال الجلسة:", err && (err.code || err.message));
        return null;
      }
    })();
  }
})();

// التاجر المسجل حالياً
let currentMerchant = null;

// باقة الـ VIP المحددة حالياً (مطابقة لأسعار البرنامج تماماً)
let currentVipPlan = { name: "VIP 6 أشهر (الأكثر طلباً)", price: 500, months: 6 };

// ==========================================================================
// تهيئة الصفحة عند التحميل
// ==========================================================================
document.addEventListener("DOMContentLoaded", function () {
  authReady.then(initRealtimeSync);
  checkSavedMerchantSession();
  setupShowcaseTabs();
  setupFormEventListeners();
});

// ==========================================================================
// 2. مزامنة التحديثات والصيانة لحظياً
// ==========================================================================
function initRealtimeSync() {
  if (!db) return;

  // أ. فحص وضع صيانة الموقع
  db.ref("Alio7/system_control/maintenance/website").on("value", (snapshot) => {
    const data = snapshot.val();
    const maintScreen = document.getElementById("website-maintenance-screen");
    if (!maintScreen) return;

    if (data && data.active === true) {
      document.getElementById("maint-message-text").innerText =
        data.message || "الموقع قيد التحديث والصيانة لنقدم لكم أفضل خدمة، سنعود للعمل قريباً...";
      document.getElementById("maint-endtime-text").innerText =
        data.expectedEndTime ? `الموعد المتوقع: ${data.expectedEndTime}` : "قريباً جداً";
      maintScreen.classList.add("active");
      document.body.style.overflow = "hidden";
    } else {
      maintScreen.classList.remove("active");
      document.body.style.overflow = "auto";
    }
  });

  // ب. قراءة تحديثات نسخة الكمبيوتر لحظياً
  db.ref("Alio7/system_control/app_updates/pc").on("value", (snapshot) => {
    const pc = snapshot.val();
    if (pc) {
      const verText = pc.version || "v1.0.0";
      const pcVerElements = document.querySelectorAll(".pc-version-val");
      pcVerElements.forEach((el) => (el.innerText = verText));

      if (pc.updateUrl && pc.updateUrl.trim() !== "" && pc.updateUrl !== "#") {
        const downloadUrl = pc.updateUrl.trim();
        const pcDownloadBtns = document.querySelectorAll(".btn-download-pc");
        pcDownloadBtns.forEach((btn) => {
          btn.setAttribute("href", downloadUrl);
          btn.setAttribute("target", "_blank");
        });
      }

      const pcNotes = document.getElementById("pc-release-notes");
      if (pcNotes && pc.notes) {
        pcNotes.innerText = pc.notes;
      }
    }
  });

  // ج. قراءة تحديثات تطبيق الموبايل لحظياً
  db.ref("Alio7/system_control/app_updates/android").on("value", (snapshot) => {
    const android = snapshot.val();
    if (android) {
      const verText = android.version || "v1.0.0";
      const androidVerElements = document.querySelectorAll(".android-version-val");
      androidVerElements.forEach((el) => (el.innerText = verText));

      if (android.updateUrl && android.updateUrl.trim() !== "" && android.updateUrl !== "#") {
        const downloadUrl = android.updateUrl.trim();
        const androidDownloadBtns = document.querySelectorAll(".btn-download-android");
        androidDownloadBtns.forEach((btn) => {
          btn.setAttribute("href", downloadUrl);
          btn.setAttribute("target", "_blank");
        });
      }

      const androidNotes = document.getElementById("android-release-notes");
      if (androidNotes && android.notes) {
        androidNotes.innerText = android.notes;
      }
    }
  });
}

// ==========================================================================
// 3. دوال تنظيف وتنسيق أرقام الهواتف (مثل كود البرنامج الأصلي تماماً)
// ==========================================================================
function toLatinDigits(str) {
  // يحوّل الأرقام العربية (٠١٢...) والفارسية (۰۱۲...) إلى أرقام إنجليزية
  return String(str)
    .replace(/[\u0660-\u0669]/g, (d) => d.charCodeAt(0) - 0x0660)
    .replace(/[\u06F0-\u06F9]/g, (d) => d.charCodeAt(0) - 0x06F0);
}

function normalizePhone(phone) {
  if (!phone) return "";
  let clean = toLatinDigits(phone).replace(/\D/g, ""); // أرقام فقط
  if (clean.startsWith("0020")) clean = clean.substring(4);
  if (clean.startsWith("20") && clean.length > 10) clean = clean.substring(2);
  if (clean.startsWith("1") && clean.length === 10) clean = "0" + clean;
  return clean;
}

// ----- أدوات مساعدة للاتصال والأخطاء -----
function withTimeout(promise, ms = 15000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("TIMEOUT")), ms))
  ]);
}

function friendlyError(err) {
  const code = (err && err.code) || "";
  const msg = (err && err.message) || String(err || "");
  const all = `${code} ${msg}`;
  if (msg === "TIMEOUT") return "انتهت مهلة الاتصال بالسيرفر. تأكد من الإنترنت وحاول مرة أخرى.";
  if (/permission[_ ]denied/i.test(all)) {
    if (authError && authError.code === "auth/operation-not-allowed") {
      return "تسجيل الدخول المجهول (Anonymous) غير مفعّل في Firebase، وقواعد القاعدة تمنع القراءة. فعّله من Authentication.";
    }
    return "تعذر الوصول لقاعدة البيانات بسبب صلاحيات Firebase (Rules). راجع إعدادات القواعد.";
  }
  if (code === "auth/network-request-failed" || /network/i.test(msg)) return "مشكلة في الاتصال بالإنترنت. حاول مرة أخرى.";
  return msg || "خطأ غير معروف";
}

// ----- البحث عن حساب التاجر بكل صيغ المفتاح المحتملة -----
function candidateKeys(phone) {
  const local = phone;                                   // 01012345678
  const noZero = local.startsWith("0") ? local.substring(1) : local; // 1012345678
  const intl = "20" + noZero;                            // 201012345678
  const keys = [local, "+" + local, "20" + local, intl, "+" + intl, noZero];
  return [...new Set(keys)].filter((k) => k && !/[.#$\[\]\/]/.test(k));
}

// يرجع { key, data } أو null إذا لم يوجد، ويرمي الخطأ إذا فشلت القراءة (صلاحيات/شبكة)
async function findUserNode(phone) {
  const results = await Promise.all(
    candidateKeys(phone).map(async (key) => {
      try {
        const snap = await db.ref(`Alio7/${key}`).once("value");
        return { key, snap, error: null };
      } catch (error) {
        return { key, snap: null, error };
      }
    })
  );
  const found = results.find((r) => r.snap && r.snap.exists());
  if (found) return { key: found.key, data: found.snap.val() || {} };
  const failed = results.find((r) => r.error);
  if (failed) throw failed.error;
  return null;
}

function dbPasswordMatches(userData, input) {
  const wanted = String(input).trim();
  return ["password", "pass", "pwd"].some(
    (f) => userData[f] !== undefined && userData[f] !== null && String(userData[f]).trim() === wanted
  );
}

// محاولة الدخول بحساب Firebase Auth (البريد = الهاتف@smartshop.com مثل البرنامج الأصلي)
async function firebaseAuthLogin(keys, password) {
  if (!auth) return false;
  for (const k of [...new Set(keys)]) {
    try {
      await auth.signInWithEmailAndPassword(`${k}@smartshop.com`, password);
      return true;
    } catch (err) {
      if (err && (err.code === "auth/too-many-requests" || err.code === "auth/network-request-failed")) break;
    }
  }
  return false;
}

// ----- الجلسة المحفوظة (نخزّن بيانات الملف الشخصي فقط، بدون كلمة المرور) -----
const SESSION_KEY = "tager_pro_merchant";

function buildSession(userData, dbKey, phone) {
  const d = userData || {};
  return {
    phone: phone,
    dbKey: dbKey,
    shopName: d.shopName || "",
    ownerName: d.ownerName || "",
    shopAddress: d.shopAddress || "",
    shopType: d.shopType || "",
    accountStatus: d.accountStatus || "active",
    banReason: d.banReason || "",
    isVIP: d.isVIP === true || d.isVIP === "true",
    vipExpiry: d.vipExpiry || 0,
    createdAt: d.createdAt || 0,
    loginCount: d.loginCount || 0
  };
}

function saveSession(session) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch (e) {
    console.warn("تعذر حفظ الجلسة محلياً:", e);
  }
}

// ==========================================================================
// 4. إدارة حسابات التجار (تسجيل الدخول، إنشاء حساب، وفحص الحظر)
// ==========================================================================
async function checkSavedMerchantSession() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch (e) {
    localStorage.removeItem(SESSION_KEY);
    return;
  }
  if (!saved) return;

  // نعرض الحساب فوراً ثم نتحقق منه في الخلفية
  currentMerchant = saved;
  renderLoggedInUI();

  if (!db || !saved.phone) return;

  try {
    await authReady;
    const found = await withTimeout(findUserNode(normalizePhone(saved.phone)));

    if (!found) {
      // الحساب لم يعد موجوداً في القاعدة
      logoutMerchant();
      return;
    }

    if (found.data.accountStatus === "banned") {
      alert(`تم حظر هذا الحساب من قِبل الإدارة:\n${found.data.banReason || "مخالفة شروط الاستخدام"}`);
      logoutMerchant();
      return;
    }

    currentMerchant = buildSession(found.data, found.key, normalizePhone(saved.phone));
    saveSession(currentMerchant);
    renderLoggedInUI();
  } catch (err) {
    // مشكلة اتصال/صلاحيات: نُبقي المستخدم داخلاً بدل تسجيل خروجه
    console.warn("تعذر التحقق من الجلسة المحفوظة:", err && (err.code || err.message));
  }
}

function renderLoggedInUI() {
  const accountBtn = document.getElementById("nav-account-btn");
  if (!accountBtn || !currentMerchant) return;

  const vipBadge = currentMerchant.isVIP ? " ⭐ VIP" : "";
  const displayName = currentMerchant.shopName || currentMerchant.ownerName || "حسابي";
  accountBtn.innerHTML = '<i class="fa-solid fa-store"></i> <span></span>';
  accountBtn.querySelector("span").textContent = displayName + vipBadge;
  accountBtn.classList.add("logged-in");
}

function showAuthModal(tab = "login") {
  const modal = document.getElementById("auth-modal");
  if (!modal) return;

  if (currentMerchant) {
    renderMerchantProfileView();
  } else {
    switchAuthTab(tab);
  }
  modal.classList.add("active");
}

function closeAuthModal() {
  const modal = document.getElementById("auth-modal");
  if (modal) modal.classList.remove("active");
}

function switchAuthTab(tab) {
  const loginTabBtn = document.getElementById("tab-btn-login");
  const registerTabBtn = document.getElementById("tab-btn-register");
  const loginForm = document.getElementById("form-login");
  const registerForm = document.getElementById("form-register");
  const profileView = document.getElementById("merchant-profile-view");

  if (profileView) profileView.style.display = "none";

  if (tab === "login") {
    loginTabBtn?.classList.add("active");
    registerTabBtn?.classList.remove("active");
    if (loginForm) loginForm.style.display = "block";
    if (registerForm) registerForm.style.display = "none";
  } else {
    registerTabBtn?.classList.add("active");
    loginTabBtn?.classList.remove("active");
    if (loginForm) loginForm.style.display = "none";
    if (registerForm) registerForm.style.display = "block";
  }
  hideAlerts();
}

function hideAlerts() {
  const alerts = document.querySelectorAll(".form-alert");
  alerts.forEach((a) => {
    a.classList.remove("error", "success");
    a.innerText = "";
  });
}

function showAlert(formContainerId, message, type = "error") {
  const container = document.getElementById(formContainerId);
  if (!container) return;
  const alertEl = container.querySelector(".form-alert");
  if (alertEl) {
    alertEl.className = `form-alert ${type}`;
    alertEl.innerText = message;
  }
}

// 4.1 دالة إنشاء حساب تاجر جديد
async function handleRegister(e) {
  if (e && e.preventDefault) e.preventDefault();
  hideAlerts();

  const phoneRaw = document.getElementById("reg-phone")?.value || "";
  const password = document.getElementById("reg-password")?.value || "";
  const shopName = document.getElementById("reg-shopname")?.value || "";
  const ownerName = document.getElementById("reg-ownername")?.value || "";
  const shopAddress = document.getElementById("reg-address")?.value || "غير محدد";
  const shopType = document.getElementById("reg-type")?.value || "تجارة عامة";

  const phone = normalizePhone(phoneRaw.trim());

  if (phone.length !== 11 || !phone.startsWith("01")) {
    showAlert("form-register", "يرجى كتابة رقم هاتف صحيح مكون من 11 رقماً يبدأ بـ 01 (مثل: 01012345678).");
    return;
  }

  if (!password || password.trim().length < 6) {
    showAlert("form-register", "يجب أن تكون كلمة المرور 6 خانات أو أكثر لحماية حسابك.");
    return;
  }

  if (!shopName.trim() || !ownerName.trim()) {
    showAlert("form-register", "يرجى كتابة اسم المحل واسم المسؤول.");
    return;
  }

  const submitBtn = document.getElementById("btn-register-submit");
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerText = "جاري إنشاء الحساب...";
  }

  try {
    if (!db) {
      throw new Error("تعذر الاتصال بقاعدة البيانات. تأكد من الإنترنت وتحميل مكتبات Firebase.");
    }

    await authReady;

    // فحص ما إذا كان الرقم مسجلاً بالفعل (بكل صيغ المفتاح)
    const existing = await withTimeout(findUserNode(phone));
    if (existing) {
      showAlert("form-register", "هذا الرقم مسجل لدينا بالفعل! اضغط على تسجيل الدخول واكتب كلمة المرور.");
      return;
    }

    // تسجيل الحساب في Firebase Auth لضمان التوافق مع البرنامج الأصلي
    if (auth) {
      try {
        await withTimeout(auth.createUserWithEmailAndPassword(`${phone}@smartshop.com`, password.trim()));
      } catch (authErr) {
        // الحساب موجود في Auth أو حدث خطأ: نكمل بجلسة Anonymous
        console.warn("Auth Notice:", authErr && (authErr.code || authErr.message));
        if (!auth.currentUser) await auth.signInAnonymously().catch(() => {});
      }
    }

    // حفظ سجل التاجر بنفس هيكل قاعدة بيانات برنامج الكمبيوتر وتطبيق الأندرويد
    const newMerchant = {
      phone: phone,
      password: password.trim(),
      shopName: shopName.trim(),
      ownerName: ownerName.trim(),
      shopAddress: shopAddress.trim(),
      shopType: shopType.trim(),
      accountStatus: "active",
      banReason: "",
      isVIP: false,
      vipExpiry: 0,
      createdAt: Date.now(),
      loginCount: 1,
      presence: {
        isOnline: true,
        lastSeen: Date.now(),
        platform: "web",
        deviceName: "الموقع الرسمي"
      }
    };

    await withTimeout(db.ref(`Alio7/${phone}`).set(newMerchant));

    currentMerchant = buildSession(newMerchant, phone, phone);
    saveSession(currentMerchant);

    showAlert("form-register", "تم إنشاء حسابك بنجاح! يعمل حسابك الآن فوراً على الكمبيوتر والموبايل.", "success");

    setTimeout(() => {
      renderLoggedInUI();
      closeAuthModal();
    }, 1200);

  } catch (err) {
    console.error("Register Error:", err);
    showAlert("form-register", "حدث خطأ أثناء إنشاء الحساب: " + friendlyError(err));
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerText = "إنشاء الحساب فوراً";
    }
  }
}

// 4.2 دالة تسجيل الدخول
async function handleLogin(e) {
  if (e && e.preventDefault) e.preventDefault();
  hideAlerts();

  const phoneRaw = document.getElementById("login-phone")?.value || "";
  const password = (document.getElementById("login-password")?.value || "").trim();

  const phone = normalizePhone(phoneRaw.trim());

  if (!phone || !password) {
    showAlert("form-login", "يرجى إدخال رقم الهاتف وكلمة المرور.");
    return;
  }

  const submitBtn = document.getElementById("btn-login-submit");
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerText = "جاري التحقق من الحساب...";
  }

  try {
    if (!db) {
      throw new Error("تعذر الاتصال بقاعدة البيانات. تأكد من الإنترنت وتحميل مكتبات Firebase.");
    }

    // ننتظر جاهزية جلسة Firebase قبل القراءة (يمنع خطأ permission_denied)
    await authReady;

    // جلب بيانات الحساب بكل صيغ المفتاح (01..، +01..، 20..)
    const found = await withTimeout(findUserNode(phone));

    if (!found) {
      showAlert("form-login", "رقم الهاتف غير مسجل. اضغط على (حساب جديد) للتسجيل في ثواني.");
      return;
    }

    const matchedKey = found.key;
    const userData = found.data;

    // كلمة المرور: تُقبل إذا طابقت المسجلة في القاعدة أو إذا نجح الدخول بحساب Firebase Auth
    let passOk = dbPasswordMatches(userData, password);
    const authOk = await withTimeout(firebaseAuthLogin([phone, matchedKey], password)).catch(() => false);
    if (!passOk && authOk) passOk = true;

    if (!passOk) {
      showAlert("form-login", "كلمة المرور غير صحيحة! يرجى التأكد وإعادة المحاولة.");
      return;
    }

    // نضمن وجود جلسة (Anonymous على الأقل) لو لم ينجح الدخول بالبريد
    if (auth && !auth.currentUser) await auth.signInAnonymously().catch(() => {});

    // فحص حالة الحظر من الإدارة
    if (userData.accountStatus === "banned") {
      showAlert("form-login", `تم حظر هذا الحساب من قِبل الإدارة:\n${userData.banReason || "مخالفة شروط الاستخدام"}`);
      return;
    }

    // تحديث عدد مرات الدخول (لا يمنع الدخول إن فشل)
    const newCount = (parseInt(userData.loginCount, 10) || 0) + 1;
    await withTimeout(db.ref(`Alio7/${matchedKey}/loginCount`).set(newCount)).catch(() => {});

    currentMerchant = buildSession({ ...userData, loginCount: newCount }, matchedKey, phone);
    saveSession(currentMerchant);

    const passInput = document.getElementById("login-password");
    if (passInput) passInput.value = "";

    showAlert("form-login", "تم تسجيل الدخول بنجاح!", "success");

    setTimeout(() => {
      renderLoggedInUI();
      closeAuthModal();
    }, 800);

  } catch (err) {
    console.error("Login Error:", err);
    showAlert("form-login", "تعذر تسجيل الدخول: " + friendlyError(err));
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerText = "دخول إلى الحساب";
    }
  }
}

// 4.3 عرض بيانات التاجر بعد تسجيل الدخول
function renderMerchantProfileView() {
  const modalTabs = document.querySelector(".modal-tabs");
  const loginForm = document.getElementById("form-login");
  const registerForm = document.getElementById("form-register");
  const profileView = document.getElementById("merchant-profile-view");

  if (modalTabs) modalTabs.style.display = "none";
  if (loginForm) loginForm.style.display = "none";
  if (registerForm) registerForm.style.display = "none";

  if (profileView && currentMerchant) {
    profileView.style.display = "block";
    document.getElementById("profile-shop-name").innerText = currentMerchant.shopName || "متجري";
    document.getElementById("profile-owner-name").innerText = currentMerchant.ownerName ? `المسؤول: ${currentMerchant.ownerName}` : "";
    document.getElementById("profile-phone").innerText = currentMerchant.phone || "";
    document.getElementById("profile-vip-status").innerText = currentMerchant.isVIP ? "👑 حساب VIP مفعل" : "حساب عادي مجاني";
    document.getElementById("profile-vip-status").style.color = currentMerchant.isVIP ? "#FFD700" : "#94A3B8";
  }
}

function logoutMerchant() {
  currentMerchant = null;
  localStorage.removeItem("tager_pro_merchant");

  const accountBtn = document.getElementById("nav-account-btn");
  if (accountBtn) {
    accountBtn.innerHTML = `<i class="fa-solid fa-user"></i> <span>دخول / حساب جديد</span>`;
    accountBtn.classList.remove("logged-in");
  }

  const modalTabs = document.querySelector(".modal-tabs");
  if (modalTabs) modalTabs.style.display = "flex";
  switchAuthTab("login");
  closeAuthModal();
}

// ==========================================================================
// 5. إدارة طلبات اشتراك الـ VIP (مطابقة لأسعار البرنامج تماماً)
// ==========================================================================
function openVipModalWithPlan(planName, price) {
  currentVipPlan = { name: planName, price: price };
  
  // تحديث محدد المدة في النافذة
  const select = document.getElementById("vip-duration-select");
  if (select) {
    for (let opt of select.options) {
      if (opt.value.includes(price.toString())) {
        select.value = opt.value;
        break;
      }
    }
  }

  showVipModal();
}

function onVipSelectChange(selectElem) {
  const val = selectElem.value;
  const parts = val.split("|");
  const months = parseInt(parts[0]) || 1;
  const price = parseInt(parts[1]) || 100;

  const names = {
    1: "VIP شهر واحد (عرض البداية)",
    3: "VIP 3 أشهر (وفر 20 ج)",
    6: "VIP 6 أشهر (⭐ الأكثر طلباً)",
    12: "VIP سنة كاملة (وفر 300 ج)"
  };

  currentVipPlan = {
    name: names[months] || `VIP ${months} أشهر`,
    price: price,
    months: months
  };

  const planText = document.getElementById("vip-plan-selected");
  if (planText) {
    planText.innerText = `${currentVipPlan.name} (${currentVipPlan.price} ج.م)`;
  }
}

function showVipModal() {
  const modal = document.getElementById("vip-request-modal");
  if (!modal) return;

  const planText = document.getElementById("vip-plan-selected");
  if (planText) {
    planText.innerText = `${currentVipPlan.name} (${currentVipPlan.price} ج.م)`;
  }

  if (currentMerchant) {
    const phoneInput = document.getElementById("vip-phone");
    const nameInput = document.getElementById("vip-name");
    if (phoneInput) phoneInput.value = currentMerchant.phone || "";
    if (nameInput) nameInput.value = currentMerchant.shopName || currentMerchant.ownerName || "";
  }

  modal.classList.add("active");
}

function closeVipModal() {
  const modal = document.getElementById("vip-request-modal");
  if (modal) modal.classList.remove("active");
}

async function handleVipRequestSubmit(e) {
  if (e && e.preventDefault) e.preventDefault();
  
  const phoneRaw = document.getElementById("vip-phone")?.value || "";
  const name = document.getElementById("vip-name")?.value || "";
  const transferPhoneRaw = document.getElementById("vip-transfer-phone")?.value || "";
  const transferRef = document.getElementById("vip-transfer-ref")?.value || "";

  const phone = normalizePhone(phoneRaw.trim());
  const transferPhone = normalizePhone(transferPhoneRaw.trim());

  if (!phone || !name.trim() || !transferPhone) {
    alert("يرجى كتابة رقم هاتف حسابك، اسم المحل، ورقم الهاتف الذي قمت بالتحويل منه.");
    return;
  }

  const submitBtn = document.getElementById("btn-vip-submit");
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerText = "جاري إرسال إشعار التحويل للإدارة...";
  }

  try {
    const reqId = "req_" + Date.now();
    const reqPayload = {
      id: reqId,
      userPhone: phone,
      userName: name.trim(),
      planName: currentVipPlan.name,
      price: currentVipPlan.price,
      transferPhone: transferPhone,
      transferName: transferRef.trim() || "تحويل فودافون كاش / إنستاباي",
      notes: `طلب اشتراك ${currentVipPlan.name} مرسل عبر الموقع الرسمي`,
      requestTime: Date.now(),
      status: "pending",
      source: "website"
    };

    // إرسال الطلب للوحة الإدارة الرئيسية ليظهر للمشرف فوراً
    await db.ref(`Alio7/admin/vip_requests/${reqId}`).set(reqPayload);

    // تسجيل الطلب أيضاً تحت حساب المستخدم في حال كان الحساب موجوداً
    await db.ref(`Alio7/${phone}/vipRequests/${reqId}`).set(reqPayload).catch(() => {});

    alert(`تم استلام إشعار التحويل بنجاح!\nسيقوم فريق الدعم بمراجعة الحوالة وتفعيل باقة (${currentVipPlan.name}) لحسابك خلال دقائق.`);
    closeVipModal();

  } catch (err) {
    console.error("VIP Request Error:", err);
    alert("حدث خطأ أثناء إرسال الطلب: " + (err.message || err));
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerText = "إرسال إشعار التحويل للإدارة وتفعيل الحساب";
    }
  }
}

// ==========================================================================
// 6. معرض الصور الحقيقية للبرنامج
// ==========================================================================
const realShowcaseData = {
  pc: {
    headerTitle: "شاشة الكاشير ونقطة البيع في نسخة الكمبيوتر",
    title: "نقطة بيع سريعة تدعم قارئ الباركود والطابعات",
    desc: "شاشة كاشير عملية جداً تتيح لك البيع بالباركود أو البحث السريع باسم السلعة، حساب الخصم والإجمالي بضغطة واحدة، وطباعة فواتير حرارية وإرسالها فوراً لواتساب العميل.",
    image: "assets/pc_mockup.jpg",
    caption: "شاشة المبيعات والكاشير وقراءة الباركود المتصلة بطابعة الفواتير",
    features: [
      "تنقل فوري بزر Enter في لوحة المفاتيح لإدخال المنتجات بدون لمس الماوس",
      "تنبيه موحد ذكي يوضح عدد النواقص الإجمالي بدون إزعاج متكرر",
      "قسم مخصص للإيرادات والخدمات المستقلة غير المأخوذة من المخزن"
    ]
  },
  mobile: {
    headerTitle: "تطبيق الموبايل لمتابعة المبيعات من هاتفك",
    title: "شغل محلك من الكمبيوتر وتابع مبيعاتك من موبايلك",
    desc: "تطبيق أندرويد متزامن لحظياً مع جهاز الكمبيوتر في المحل؛ يمكنك معرفة إجمالي مبيعات اليوم، الفواتير الجديدة، وحركة الصندوق في أي وقت ومن أي مكان.",
    image: "assets/mobile_mockup.jpg",
    caption: "واجهة تطبيق الهاتف: لوحة مبيعات، إصدار فواتير، ومشاركة فورية عبر واتساب",
    features: [
      "متابعة حية للمبيعات والأرباح من أي مكان خارج المحل",
      "إمكانية إصدار فواتير سريعة بالهاتف ومشاركتها مع الزبائن",
      "تطبيق خفيف جداً وسلس ويعمل على جميع هواتف الأندرويد"
    ]
  },
  invoice: {
    headerTitle: "نماذج الفواتير الرسمية والطباعة الحرارية",
    title: "فواتير أنيقة وواضحة ترضي زبائنك",
    desc: "يدعم تاجر برو طباعة الفواتير الحرارية بجميع مقاساتها (80mm و 58mm) وفواتير مقاس A4، بالإضافة لإرسال الفاتورة كصورة أو رسالة منسقة عبر واتساب للعميل بضغطة زر.",
    image: "assets/invoice_sample.jpg",
    caption: "نموذج فعلي لفواتير تاجر برو المطبوعة والجاهزة للمشاركة عبر واتساب",
    features: [
      "تنسيق رسمي يحتوي على اسم المحل، التاريخ، رقم الفاتورة، وتفاصيل الأصناف",
      "إمكانية إضافة اسم الزبون وتحديد نوع الدفع (كاش أو آجل)",
      "إرسال مباشر إلى رقم واتساب العميل دون الحاجة لحفظ الرقم في جهات الاتصال"
    ]
  },
  inventory: {
    headerTitle: "إدارة المخزن وجرد الأصناف والنواقص",
    title: "تحكم كامل في بضاعتك وأسعار الجملة والقطاعي",
    desc: "تنظيم محكم لجميع منتجاتك، معرفة تكلفة الشراء وسعر البيع للقطاعي والجملة، مع تنبيه ذكي مجمع يوضح عدد الأصناف التي أوشكت على النفاد لشراء النواقص أولاً بأول.",
    image: "assets/pc_mockup.jpg",
    caption: "شاشة المخزن: أسعار الشراء، البيع قطاعي، الجملة، والكميات المتبقية",
    features: [
      "إدخال منظم للأصناف بضغطة Enter متتالية بدون الحاجة للمس الفأرة نهائياً",
      "معرفة الأرباح المتوقعة من كل صنف بوضوح تام",
      "كشف نواقص مجمع في تنبيه واحد أنيق بدون إغراق الشاشة بإشعارات متكررة"
    ]
  }
};

function setupShowcaseTabs() {
  const tabBtns = document.querySelectorAll(".showcase-tab-btn");
  tabBtns.forEach((btn) => {
    btn.addEventListener("click", function () {
      tabBtns.forEach((b) => b.classList.remove("active"));
      this.classList.add("active");
      const tabKey = this.getAttribute("data-tab");
      renderShowcaseContent(tabKey);
    });
  });
}

function renderShowcaseContent(key) {
  const data = realShowcaseData[key];
  if (!data) return;

  const headerTitleEl = document.getElementById("showcase-header-title");
  const titleEl = document.getElementById("mockup-title");
  const descEl = document.getElementById("mockup-desc");
  const featsEl = document.getElementById("mockup-features-list");
  const imgEl = document.getElementById("mockup-main-image");
  const captionEl = document.getElementById("mockup-image-caption");

  if (headerTitleEl) headerTitleEl.innerText = data.headerTitle;
  if (titleEl) titleEl.innerText = data.title;
  if (descEl) descEl.innerText = data.desc;
  if (imgEl) imgEl.src = data.image;
  if (captionEl) captionEl.innerText = data.caption;

  if (featsEl && data.features) {
    featsEl.innerHTML = data.features
      .map((f) => `<div class="mockup-feat-item"><i class="fa-solid fa-circle-check"></i> <span>${f}</span></div>`)
      .join("");
  }
}

// ==========================================================================
// 7. ربط النماذج والأزرار
// ==========================================================================
function setupFormEventListeners() {
  // فتح وإغلاق القائمة في الموبايل
  const navToggle = document.getElementById("nav-toggle-btn");
  const navLinks = document.querySelector(".nav-links");
  if (navToggle && navLinks) {
    navToggle.addEventListener("click", () => {
      const isVisible = navLinks.style.display === "flex";
      navLinks.style.display = isVisible ? "none" : "flex";
    });
  }

  // نموذج تسجيل الدخول
  const loginForm = document.getElementById("form-login-element");
  if (loginForm) {
    loginForm.addEventListener("submit", handleLogin);
  }

  // نموذج إنشاء حساب جديد
  const regForm = document.getElementById("form-register-element");
  if (regForm) {
    regForm.addEventListener("submit", handleRegister);
  }

  // نموذج طلب VIP
  const vipForm = document.getElementById("vip-request-form");
  if (vipForm) {
    vipForm.addEventListener("submit", handleVipRequestSubmit);
  }
}
