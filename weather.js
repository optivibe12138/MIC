/* ==========================================================
   OPTIVIBE · 实时天气与生活微提醒
   融合参考：greywen/web-weather (Canvas 粒子细节) × cos-design (强度分级) × Overmorrow (精简有用指标)
   ========================================================== */

window.OptivibeWeather = (function () {
  "use strict";

  const CACHE_KEY = "optivibe_weather_v4";
  const PREV_KEY = "optivibe_weather_v3";
  const CACHE_TTL = 30 * 60 * 1000;
  const QQ_MAP_KEY = "L7VBZ-QOSEZ-6S3XG-ZHRD3-BJJYT-NBFLI";

  let activeRaf = null;

  function isCoordText(str) {
    return typeof str === "string" && /^\s*\d+(?:\.\d+)?°[NS]\s*,\s*\d+(?:\.\d+)?°[EW]\s*$/.test(str);
  }

  function loadStore() {
    try {
      const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || "") || null;
      if (raw) {
        const cleanCity = isCoordText(raw.cityName) ? "" : (raw.cityName || "");
        return {
          enabled: true,
          cityName: cleanCity,
          lat: typeof raw.lat === "number" ? raw.lat : null,
          lon: typeof raw.lon === "number" ? raw.lon : null,
          data: raw.data || null,
          updatedAt: Number(raw.updatedAt) || 0,
        };
      }
      // 自动继承旧版本已定位的坐标与城市名，立即重拉逐小时数据
      const old = JSON.parse(localStorage.getItem(PREV_KEY) || "") || {};
      return {
        enabled: true,
        cityName: isCoordText(old.cityName) ? "" : (old.cityName || ""),
        lat: typeof old.lat === "number" ? old.lat : null,
        lon: typeof old.lon === "number" ? old.lon : null,
        data: null,
        updatedAt: 0,
      };
    } catch {
      return { enabled: true, cityName: "", lat: null, lon: null, data: null, updatedAt: 0 };
    }
  }
  function saveStore(st) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(st)); } catch {}
    return st;
  }

  function codeToMood(code) {
    const c = Number(code) || 0;
    if (c === 0 || c === 1) return { kind: "sun", label: c === 0 ? "晴" : "晴朗", intensity: 1 };
    if (c === 2 || c === 3) return { kind: "cloud", label: c === 2 ? "多云" : "阴", intensity: c === 3 ? 1.2 : 0.8 };
    if (c === 45 || c === 48) return { kind: "fog", label: "有雾", intensity: 1 };
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) {
      return { kind: "snow", label: c >= 75 ? "大雪" : "小雪", intensity: c >= 75 ? 1.6 : 1 };
    }
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || (c >= 95 && c <= 99)) {
      const heavy = c === 63 || c === 65 || c === 81 || c === 82 || c >= 95;
      return { kind: "rain", label: c >= 95 ? "雷雨" : heavy ? "中大雨" : "小雨", intensity: heavy ? 1.7 : 0.9 };
    }
    return { kind: "cloud", label: "多云", intensity: 0.8 };
  }

  function iconSvg(kind, size = 16) {
    const s = size;
    if (kind === "sun") {
      return `<svg class="px-svg" width="${s}" height="${s}" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true"><rect x="4" y="4" width="4" height="4" fill="#eab33d"/><rect x="5" y="1" width="2" height="2" fill="#eab33d"/><rect x="5" y="9" width="2" height="2" fill="#eab33d"/><rect x="1" y="5" width="2" height="2" fill="#eab33d"/><rect x="9" y="5" width="2" height="2" fill="#eab33d"/></svg>`;
    }
    if (kind === "rain") {
      return `<svg class="px-svg" width="${s}" height="${s}" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="2" width="5" height="2" fill="#8f8277"/><rect x="2" y="4" width="8" height="3" fill="#a89a8d"/><rect x="3" y="8" width="1" height="2" fill="#5e8fb0"/><rect x="6" y="9" width="1" height="2" fill="#5e8fb0"/><rect x="9" y="8" width="1" height="2" fill="#5e8fb0"/></svg>`;
    }
    if (kind === "snow") {
      return `<svg class="px-svg" width="${s}" height="${s}" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="2" width="5" height="2" fill="#a89a8d"/><rect x="2" y="4" width="8" height="3" fill="#cbbcae"/><rect x="3" y="9" width="2" height="2" fill="#f7f4ef"/><rect x="7" y="8" width="2" height="2" fill="#f7f4ef"/></svg>`;
    }
    if (kind === "fog") {
      return `<svg class="px-svg" width="${s}" height="${s}" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true"><rect x="1" y="3" width="8" height="2" fill="#a89a8d"/><rect x="3" y="6" width="8" height="2" fill="#c2b4a7"/><rect x="2" y="9" width="7" height="1" fill="#a89a8d"/></svg>`;
    }
    return `<svg class="px-svg" width="${s}" height="${s}" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true"><rect x="4" y="3" width="5" height="2" fill="#b5a596"/><rect x="2" y="5" width="8" height="3" fill="#cbbcae"/><rect x="3" y="8" width="6" height="1" fill="#9c8d80"/></svg>`;
  }

  function getActiveMood(store) {
    if (!store.data) return null;
    return codeToMood(store.data.curCode);
  }

  function getWarmTip(store, isNight) {
    if (!store.data) return "";
    const d = store.data;
    const cur = codeToMood(d.curCode).kind;
    const tmr = codeToMood(d.tmrCode).kind;
    const diff = (typeof d.todayMin === "number" && typeof d.tmrMin === "number") ? (d.todayMin - d.tmrMin) : 0;

    if (cur === "snow") return "外面正在下雪，路上滑，慢点走";
    if (cur === "rain") return isNight ? "窗外有雨，早点休息" : "外面在下雨，出门记得带伞";
    if (cur === "fog") return "起雾了，出门注意慢行";
    if (diff >= 4) return `明天降温 ${diff}°，记得添件外套`;
    if ((d.tmrRainProb || 0) >= 60 || tmr === "rain") return "明天可能转雨，提前备把伞";
    if (tmr === "sun" && d.tmrMax >= 15 && d.tmrMax <= 28) return "明天是个大晴天，适合出门走走";
    if (diff <= -4) return `明天回暖约 ${Math.abs(diff)}°，穿轻便些`;
    if (d.humidity >= 80) return "空气偏潮，注意通风除湿";
    return "";
  }

  function fmtHourHHMM(isoStr) {
    if (!isoStr || typeof isoStr !== "string") return "--:--";
    const m = isoStr.match(/T(\d{2}:\d{2})/);
    return m ? m[1] : "--:--";
  }

  async function fetchJsonWithTimeout(url, ms = 5500) {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(tid);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      clearTimeout(tid);
      return null;
    }
  }

  async function reverseCity(lat, lon) {
    const hasZh = (s) => /[\u4e00-\u9fff]/.test(s);
    const joinParts = (...arr) => {
      const out = [];
      for (const x of arr) {
        const t = String(x || "").trim();
        if (t && !out.includes(t)) out.push(t);
      }
      return out.join(" · ");
    };

    const tryPhoton = async () => {
      const j = await fetchJsonWithTimeout(
        `https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}&lang=default`,
        6500
      );
      const p = j && Array.isArray(j.features) && j.features[0] ? j.features[0].properties : null;
      if (!p) return "";
      const txt = joinParts(p.city || p.state, p.district || p.county || p.locality);
      return txt || p.name || "";
    };

    const tryBigDataCloud = async () => {
      // 浏览器端直接请求（使用用户本机/手机网络 IP，返回中文省市与区县）
      const j = await fetchJsonWithTimeout(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=zh`,
        6500
      );
      if (!j) return "";
      return joinParts(j.city || j.principalSubdivision, j.locality);
    };

    const tryNominatim = async () => {
      const j = await fetchJsonWithTimeout(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&accept-language=zh-CN&zoom=14`,
        6500
      );
      if (!j || !j.address) return "";
      const a = j.address;
      const txt = joinParts(
        a.city || a.state || a.province || a.municipality,
        a.city_district || a.district || a.county || a.suburb || a.town
      );
      return txt || j.name || "";
    };

    const tryArcGIS = async () => {
      // 全球 CDN 兜底，避免国内移动网络全部超时导致一直显示「正在解析地名」
      const j = await fetchJsonWithTimeout(
        `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?f=json&location=${lon},${lat}&langCode=zh-CN`,
        6500
      );
      const a = j && j.address ? j.address : null;
      if (!a) return "";
      return joinParts(a.City || a.Region, a.District || a.Neighborhood);
    };

    const tryTencentJsonp = () => new Promise((resolve) => {
      if (!QQ_MAP_KEY) { resolve(""); return; }
      const cbName = "__ovQqGeo_" + Math.random().toString(36).slice(2, 9);
      const script = document.createElement("script");
      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        clearTimeout(tid);
        try { delete window[cbName]; } catch { window[cbName] = undefined; }
        if (script.parentNode) script.parentNode.removeChild(script);
        resolve(val || "");
      };
      const tid = setTimeout(() => done(""), 5500);
      window[cbName] = (res) => {
        if (res && res.status === 0 && res.result) {
          const ac = res.result.address_component || {};
          const ref = res.result.address_reference || {};
          const city = ac.city || ac.province || "";
          const dist = ac.district || (ref.town && ref.town.title) || "";
          done(joinParts(city, dist && dist !== city ? dist : ""));
          return;
        }
        done("");
      };
      script.onerror = () => done("");
      script.src = `https://apis.map.qq.com/ws/geocoder/v1/?location=${encodeURIComponent(lat + "," + lon)}&key=${QQ_MAP_KEY}&output=jsonp&callback=${cbName}`;
      document.head.appendChild(script);
    });

    // 1. 优先走腾讯位置服务 JSONP（国内 4G/5G 直连毫秒级返回中文市/区，无需 VPN）
    const qqHit = await tryTencentJsonp();
    if (qqHit && !isCoordText(qqHit)) return qqHit;

    // 2. 海外/兜底：并行请求 4 家免费接口，优先返回中文地名
    const results = await Promise.all([
      tryPhoton(),
      tryBigDataCloud(),
      tryNominatim(),
      tryArcGIS(),
    ]);
    const zhHit = results.find((r) => r && !isCoordText(r) && hasZh(r));
    if (zhHit) return zhHit;
    const anyHit = results.find((r) => r && !isCoordText(r));
    return anyHit || "";
  }

  async function searchCity(query) {
    const q = String(query || "").trim();
    if (!q) return [];
    const j = await fetchJsonWithTimeout(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=zh&format=json`,
      6000
    );
    if (!j || !Array.isArray(j.results)) return [];
    return j.results.map((r) => {
      const subParts = [r.admin1, r.admin2 && r.admin2 !== r.name ? r.admin2 : "", r.country].filter(Boolean);
      return {
        name: r.name || "",
        display: [r.admin1 && r.admin1 !== r.name ? r.admin1 : "", r.name].filter(Boolean).join(" · "),
        sub: subParts.join(" · "),
        lat: r.latitude,
        lon: r.longitude,
      };
    });
  }

  async function fetchWeather(lat, lon) {
      const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code` +
      `&hourly=temperature_2m,weather_code,precipitation_probability` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset` +
      `&timezone=auto&forecast_days=2`;
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 7000);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(tid);
      if (!res.ok) throw new Error("weather-http");
      const j = await res.json();
      const cur = j.current || {};
      const dl = j.daily || {};
      const hr = j.hourly || {};
      const hTimes = hr.time || [];
      const hTemps = hr.temperature_2m || [];
      const hCodes = hr.weather_code || [];
      const hProbs = hr.precipitation_probability || [];
      const nowHr = new Date().getHours();
      let startIdx = hTimes.findIndex((t) => {
        const hm = t.match(/T(\d{2})/);
        return hm && Number(hm[1]) >= nowHr;
      });
      if (startIdx < 0) startIdx = 0;
      const hourly = [];
      for (let i = 0; i < 12; i++) {
        const idx = startIdx + i;
        if (idx < hTemps.length) {
          const hm = (hTimes[idx] || "").match(/T(\d{2})/);
          hourly.push({
            hour: i === 0 ? "现在" : (hm ? `${hm[1]}时` : "--"),
            temp: Math.round(Number(hTemps[idx])),
            code: Number(hCodes[idx]) || 0,
            rainProb: Math.round(Number(hProbs[idx]) || 0),
          });
        }
      }
      return {
        temp: Math.round(Number(cur.temperature_2m)),
        feelsLike: Math.round(Number(cur.apparent_temperature)),
        humidity: Math.round(Number(cur.relative_humidity_2m)),
        wind: Math.round(Number(cur.wind_speed_10m)),
        curCode: Number(cur.weather_code) || 0,
        todayMax: Math.round(Number((dl.temperature_2m_max || [])[0])),
        todayMin: Math.round(Number((dl.temperature_2m_min || [])[0])),
        sunrise: fmtHourHHMM((dl.sunrise || [])[0]),
        sunset: fmtHourHHMM((dl.sunset || [])[0]),
        tmrCode: Number((dl.weather_code || [])[1]) || 0,
        tmrMax: Math.round(Number((dl.temperature_2m_max || [])[1])),
        tmrMin: Math.round(Number((dl.temperature_2m_min || [])[1])),
        tmrRainProb: Math.round(Number((dl.precipitation_probability_max || [])[1]) || 0),
        hourly,
      };
    } catch {
      clearTimeout(tid);
      return null;
    }
  }

  /* 轻量化像素 Canvas 天气氛围层（雨滴水花 / 雪花积雪 / 晨光 / 薄雾 / 微风细丝） */
  function renderSceneCanvas(campBg, mood, isNight, windSpeed = 0) {
    if (activeRaf) { cancelAnimationFrame(activeRaf); activeRaf = null; }
    if (!campBg) return;
    let cvs = campBg.querySelector(".wx-canvas");
    if (!mood) {
      if (cvs) cvs.remove();
      campBg.dataset.wx = "";
      return;
    }
    campBg.dataset.wx = mood.kind;
    if (!cvs) {
      cvs = document.createElement("canvas");
      cvs.className = "wx-canvas";
      cvs.setAttribute("aria-hidden", "true");
      campBg.appendChild(cvs);
    }
    const W = Math.max(240, campBg.clientWidth || 340);
    const H = Math.max(70, campBg.clientHeight || 110);
    cvs.width = W; cvs.height = H;
    const ctx = cvs.getContext("2d");

    const intensity = mood.intensity || 1;
    const nightDim = isNight ? 0.55 : 1.0; // 夜晚柔和克制，白天清晰灵动
    const windMul = Math.min(2.0, Math.max(0.6, windSpeed / 12));
    const drops = [];
    const splashes = [];
    const gusts = [];

    // 微风细丝（风速 >= 8 km/h 轻柔出现，越风大越明显）
    const gustCount = windSpeed >= 18 ? 4 : windSpeed >= 8 ? 2 : 0;
    for (let i = 0; i < gustCount; i++) {
      gusts.push({ x: Math.random() * W, y: 18 + Math.random() * (H - 36), len: 24 + Math.random() * 26, sp: 65 + windSpeed * 2.4 });
    }

    if (mood.kind === "rain") {
      const n = Math.round(30 * intensity);
      for (let i = 0; i < n; i++) {
        drops.push({ x: Math.random() * (W + 40), y: Math.random() * H, sp: 195 + Math.random() * 95, len: 10 + Math.random() * 7 });
      }
    } else if (mood.kind === "snow") {
      const n = Math.round(24 * intensity);
      for (let i = 0; i < n; i++) {
        drops.push({ x: Math.random() * W, y: Math.random() * H, sp: 22 + Math.random() * 24, sz: i % 3 === 0 ? 4 : 3, ph: Math.random() * 6.28 });
      }
    }

    let lastTs = performance.now();
    const tick = (now) => {
      if (document.hidden) { activeRaf = requestAnimationFrame(tick); return; }
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      ctx.clearRect(0, 0, W, H);

      if (mood.kind === "sun" && !isNight) {
        const pulse = 0.28 + 0.1 * Math.sin(now * 0.0022);
        const g = ctx.createLinearGradient(W, 0, W * 0.32, H);
        g.addColorStop(0, `rgba(255, 226, 138, ${pulse.toFixed(2)})`);
        g.addColorStop(1, "rgba(255, 226, 138, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "rgba(255, 246, 200, 0.78)";
        for (let i = 0; i < 6; i++) {
          const sx = (W * 0.5 + i * 28 + Math.sin(now * 0.001 + i) * 8) % W;
          const sy = (14 + i * 16 + Math.cos(now * 0.0014 + i) * 5) % H;
          ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3);
        }
      } else if (mood.kind === "cloud" && !isNight) {
        const cOff = (now * 0.012) % (W + 80);
        ctx.fillStyle = "rgba(255, 250, 242, 0.24)";
        ctx.fillRect(Math.round(cOff - 60), 12, 54, 10);
        ctx.fillRect(Math.round(((cOff + W * 0.5) % (W + 80)) - 60), 30, 62, 12);
      } else if (mood.kind === "fog") {
        const g = ctx.createLinearGradient(0, H * 0.25, 0, H);
        g.addColorStop(0, "rgba(245, 239, 229, 0)");
        g.addColorStop(1, isNight ? "rgba(62, 54, 52, 0.55)" : "rgba(245, 239, 229, 0.68)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        const drift = Math.sin(now * 0.0006) * 24;
        ctx.fillStyle = isNight ? "rgba(200, 194, 188, 0.16)" : "rgba(255, 250, 242, 0.55)";
        ctx.fillRect(Math.round(drift), Math.round(H * 0.52), W, 8);
      } else if (mood.kind === "rain") {
        ctx.strokeStyle = `rgba(255, 252, 244, ${(0.82 * nightDim).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (const d of drops) {
          d.x -= 52 * windMul * dt; d.y += d.sp * dt;
          if (d.y > H - 4) {
            if (Math.random() < 0.65) splashes.push({ x: d.x, y: H - 3, life: 0.28 });
            d.y = -10; d.x = Math.random() * (W + 40);
          }
          ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 2.6 * windMul, d.y + d.len);
        }
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 252, 244, ${(0.78 * nightDim).toFixed(2)})`;
        for (let i = splashes.length - 1; i >= 0; i--) {
          const sp = splashes[i];
          sp.life -= dt;
          if (sp.life <= 0) { splashes.splice(i, 1); continue; }
          ctx.fillRect(Math.round(sp.x - 3), sp.y, 2, 2);
          ctx.fillRect(Math.round(sp.x + 2), sp.y - 2, 2, 2);
        }
      } else if (mood.kind === "snow") {
        ctx.fillStyle = `rgba(255, 252, 246, ${(0.82 * nightDim).toFixed(2)})`;
        ctx.fillRect(0, H - 4, W, 4);
        ctx.fillStyle = `rgba(255, 252, 246, ${(0.95 * nightDim).toFixed(2)})`;
        for (const d of drops) {
          d.y += d.sp * dt;
          d.x += (Math.sin(now * 0.002 + d.ph) * 14 + windSpeed * 0.35) * dt;
          if (d.y > H) { d.y = -6; d.x = Math.random() * W; }
          if (d.x > W + 6) d.x = -4;
          ctx.fillRect(Math.round(d.x), Math.round(d.y), d.sz, d.sz);
        }
      }

      // 横向微风线条
      if (gusts.length) {
        ctx.strokeStyle = `rgba(255, 250, 242, ${(0.34 * nightDim).toFixed(2)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (const gu of gusts) {
          gu.x -= gu.sp * dt;
          if (gu.x + gu.len < 0) { gu.x = W + 20; gu.y = 18 + Math.random() * (H - 36); }
          ctx.moveTo(gu.x, gu.y); ctx.lineTo(gu.x + gu.len, gu.y);
        }
        ctx.stroke();
      }
      activeRaf = requestAnimationFrame(tick);
    };
    tick(performance.now());
  }

  return {
    CACHE_TTL,
    isCoordText,
    loadStore,
    saveStore,
    codeToMood,
    iconSvg,
    getActiveMood,
    getWarmTip,
    reverseCity,
    searchCity,
    fetchWeather,
    renderSceneCanvas,
  };
})();
