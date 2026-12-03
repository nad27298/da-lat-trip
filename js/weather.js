const timezone = 'Asia/Ho_Chi_Minh';
const offset = '+07:00';
const dayMs = 86400000;
const cacheKey = 'dalat-weather-v1';
const dateKey = (time) => new Date(time + 7 * 3600000).toISOString().slice(0, 10);
const timestamp = (time) => Date.parse(time + offset);
const formatTime = new Intl.DateTimeFormat('vi-VN', { timeZone: timezone, hour: '2-digit', minute: '2-digit' });

const icons = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  moon: '<path d="M20 15.5A8 8 0 0 1 8.5 4 8 8 0 1 0 20 15.5Z"/>',
  mixed: '<path d="M4 10a4 4 0 0 1 7-4M6 2v2M2 6l1 1M3 18a4 4 0 0 1 3-6 6 6 0 0 1 11-2 4 4 0 0 1 1 8Z"/>',
  cloud: '<path d="M6 18a4 4 0 0 1-1-8 6 6 0 0 1 11-2 5 5 0 0 1 2 10Z"/>',
  fog: '<path d="M5 10a5 5 0 0 1 9-2 4 4 0 0 1 5 3M3 14h18M5 18h14M8 21h8"/>',
  rain: '<path d="M6 14a4 4 0 0 1-1-8 6 6 0 0 1 11-2 5 5 0 0 1 2 10ZM8 17l-2 4m7-4-2 4m7-4-2 4"/>',
  storm: '<path d="M7 14a4 4 0 0 1-2-8 6 6 0 0 1 11-2 5 5 0 0 1 2 10M13 12l-4 5h5l-3 5"/>',
  snow: '<path d="M12 3v18M4 7l16 10M4 17 20 7M9 5l3 3 3-3M9 19l3-3 3 3"/>',
  unknown: '<circle cx="12" cy="12" r="9"/><path d="M10 9a2 2 0 1 1 3 2c-1 .5-1 1-1 2m0 3h.01"/>'
};

function condition(code, isDay = 1) {
  let state = ['unknown', 'Chưa rõ'];
  if (code === 0) state = isDay === 0 ? ['moon', 'Trời quang'] : ['sun', 'Trời quang'];
  if (code === 1 || code === 2) state = ['mixed', 'Có mây'];
  if (code === 3) state = ['cloud', 'Nhiều mây'];
  if ([45, 48].includes(code)) state = ['fog', 'Sương mù'];
  if ([51, 53, 55, 56, 57].includes(code)) state = ['rain', 'Mưa phùn'];
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) state = ['rain', 'Mưa'];
  if ([71, 73, 75, 77, 85, 86].includes(code)) state = ['snow', 'Tuyết'];
  if ([95, 96, 99].includes(code)) state = ['storm', 'Dông'];
  return `<svg class="weather-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[state[0]]}</svg><span>${state[1]}</span>`;
}

const degrees = (value) => Number.isFinite(value) ? `${Math.round(value)}°C` : '—';
const chance = (value) => Number.isFinite(value) ? `${Math.round(value)}%` : '—';

export function initWeather(root, days, start, end) {
  const content = root.querySelector('.weather-content');
  const status = root.querySelector('.weather-status');
  const title = root.querySelector('#weather-title');
  const endpoint = new URL('https://api.open-meteo.com/v1/forecast');
  endpoint.search = new URLSearchParams({
    latitude: '11.94', longitude: '108.44', timezone, forecast_days: '16',
    current: 'temperature_2m,weather_code,is_day',
    hourly: 'temperature_2m,weather_code,precipitation_probability,is_day',
    daily: 'temperature_2m_min,temperature_2m_max,weather_code,precipitation_probability_max'
  }).toString();
  let cache;
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey));
    if (saved?.data?.daily?.time && saved?.data?.hourly?.time && Number.isFinite(saved.fetchedAt)) {
      cache = saved;
    }
  } catch {
    // Weather works without persistent storage.
  }
  let filter = 'all';
  let pending = false;
  let failed = false;
  let lastAttempt = -Infinity;
  let timer;
  let previousMarkup;

  function render() {
    const now = Date.now();
    root.hidden = now >= end;
    if (root.hidden) return;
    const today = dateKey(now);
    const during = now >= start;
    const data = cache?.data;
    const visible = days.filter((day) => day.date >= today && (filter === 'all' || filter === day.id));
    const markup = visible.map((day) => {
      const index = data?.daily.time.indexOf(day.date) ?? -1;
      const heading = `<h4>Ngày ${day.number} · ${day.date.slice(8)}/${day.date.slice(5, 7)}</h4>`;
      if (index < 0) {
        const far = day.date > dateKey(now + 15 * dayMs);
        return `<article class="weather-day">${heading}<p>${far ? 'Chưa đến hạn dự báo' : pending ? 'Đang tải dự báo…' : 'Chưa có dự báo'}</p></article>`;
      }
      const current = data.current;
      const currentTime = timestamp(current?.time);
      const showCurrent = during && day.date === today && dateKey(cache.fetchedAt) === today
        && Number.isFinite(currentTime) && current.time.startsWith(today);
      const currentLabel = now - currentTime >= 15 * 60000 ? 'Lần gần nhất' : 'Hiện tại';
      const distant = day.date > dateKey(now + 7 * dayMs);
      let hasEarlyHour = false;
      const hours = data.hourly.time.map((time, i) => {
        if (!time.startsWith(day.date) || (during && timestamp(time) < now)) return '';
        const clock = time.slice(11, 16);
        if (clock === '05:00') {
          hasEarlyHour = true;
        }
        return `<li id="weather-${day.id}-${clock.replace(':', '')}" class="${clock === '05:00' ? 'weather-hour-early' : ''}"><strong>${clock}</strong>${condition(data.hourly.weather_code?.[i], data.hourly.is_day?.[i])}<b>${degrees(data.hourly.temperature_2m?.[i])}</b><span>Mưa ${chance(data.hourly.precipitation_probability?.[i])}</span></li>`;
      }).join('');
      return `<article class="weather-day">${heading}
        ${showCurrent ? `<div class="weather-condition">${condition(current.weather_code, current.is_day)}<strong>${degrees(current.temperature_2m)}</strong></div><p>${currentLabel} · ${formatTime.format(currentTime)} · Theo mô hình</p>` : `<div class="weather-condition">${condition(data.daily.weather_code?.[index])}</div>`}
        <p>${degrees(data.daily.temperature_2m_min?.[index])} – ${degrees(data.daily.temperature_2m_max?.[index])}</p>
        <p>Xác suất mưa cao nhất <strong>${chance(data.daily.precipitation_probability_max?.[index])}</strong></p>
        ${distant ? '<p title="Dự báo có thể thay đổi">Dự báo xa</p>' : ''}
        ${hours ? `<details data-day="${day.id}"><summary>Xem theo giờ</summary>${hasEarlyHour && day.number > 1 && day.number < days.length ? `<a class="weather-early-link" href="#weather-${day.id}-0500">05:00 · Săn mây</a>` : ''}<ul class="weather-hours" tabindex="0" aria-label="Dự báo theo giờ">${hours}</ul></details>` : ''}
      </article>`;
    }).join('') || '<p>Ngày này đã qua.</p>';
    if (markup !== previousMarkup) {
      const active = document.activeElement;
      const focusedDetails = content.contains(active) ? active.closest('details') : null;
      const focusedControl = focusedDetails
        ? ['summary', '.weather-early-link', '.weather-hours'].find((selector) => active.matches(selector))
        : null;
      const opened = new Map([...content.querySelectorAll('details[open]')].map((item) => [
        item.dataset.day, item.querySelector('.weather-hours').scrollLeft
      ]));
      content.innerHTML = markup;
      previousMarkup = markup;
      content.querySelectorAll('details').forEach((item) => {
        if (opened.has(item.dataset.day)) {
          item.open = true;
          item.querySelector('.weather-hours').scrollLeft = opened.get(item.dataset.day);
        }
      });
      if (focusedControl) {
        const dayDetails = [...content.querySelectorAll('details')]
          .find((item) => item.dataset.day === focusedDetails.dataset.day);
        const target = dayDetails?.querySelector(focusedControl)
          || dayDetails?.querySelector('summary')
          || content.querySelector('summary')
          || title;
        target.focus({ preventScroll: true });
      }
    }
    const source = cache ? `Cập nhật ${formatTime.format(cache.fetchedAt)}, ${dateKey(cache.fetchedAt).slice(8)}/${dateKey(cache.fetchedAt).slice(5, 7)}` : '';
    status.textContent = [failed ? (cache ? 'Đang dùng bản đã lưu' : 'Chưa tải được thời tiết') : '', source].filter(Boolean).join(' · ');
  }

  async function refresh() {
    clearTimeout(timer);
    const now = Date.now();
    if (now >= end) {
      render();
      return;
    }
    if (!document.hidden) {
      const during = now >= start;
      const ttl = during ? 15 * 60000 : 60 * 60000;
      const today = dateKey(now);
      const todayStart = timestamp(today + 'T00:00');
      const nextMidnight = todayStart + dayMs;
      timer = setTimeout(refresh, Math.min(now + 60000, nextMidnight, now < start ? start : end) - now);
      const needsUpdate = !cache || cache.fetchedAt < todayStart || now - cache.fetchedAt >= ttl
        || (during && !cache.data.current?.time?.startsWith(today));
      const canRetry = lastAttempt < todayStart || now - lastAttempt >= 60000;
      if (!pending && days[0].date <= dateKey(now + 15 * dayMs)
        && needsUpdate && canRetry) {
        pending = true;
        lastAttempt = now;
        render();
        try {
          const response = await fetch(endpoint, { signal: AbortSignal.timeout(10000) });
          if (!response.ok) throw new Error('Weather unavailable');
          const data = await response.json();
          if (!data.daily?.time?.length || !data.hourly?.time?.length) throw new Error('Missing forecast');
          cache = { data, fetchedAt: Date.now() };
          failed = false;
          try {
            localStorage.setItem(cacheKey, JSON.stringify(cache));
          } catch {
            // Keep the forecast in memory.
          }
        } catch {
          failed = true;
        } finally {
          pending = false;
        }
      }
    }
    if (!pending) render();
  }

  document.addEventListener('visibilitychange', refresh);
  content.addEventListener('click', (event) => {
    const link = event.target.closest('.weather-early-link');
    if (!link) return;
    event.preventDefault();
    const hour = document.getElementById(link.hash.slice(1));
    if (hour) {
      const strip = hour.parentElement;
      strip.scrollLeft += hour.getBoundingClientRect().left - strip.getBoundingClientRect().left;
      strip.focus({ preventScroll: true });
    }
  });
  window.addEventListener('pageshow', refresh);
  window.addEventListener('pagehide', () => clearTimeout(timer));
  refresh();
  return (dayId) => {
    filter = dayId;
    render();
  };
}
