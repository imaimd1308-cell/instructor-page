const SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/1DWGdNUuEKiBONM4WexhokOlg98s1fATSSI2KuX9x7TU/export?format=csv&gid=0";

const columns = {
  visible: "노출",
  featured: "추천노출",
  title: "이름",
  organization: "기관",
  target: "수강대상",
  format: "강의방식",
  courseStart: "시작일",
  courseEnd: "종료일",
  sessions: "회차",
  time: "회차당시간",
  applyStart: "신청시작일",
  applyEnd: "신청마감일",
  applyLink: "신청링크",
  applyMethod: "신청방법",
  summary: "주요내용",
  tags: "태그",
  sort: "정렬"
};

const today = new Date();
today.setHours(0, 0, 0, 0);

let detailCourses = [];
let activeCourses = [];
let pastCourses = [];
let featuredCourse = null;
let featuredCourses = [];
const pageType = document.body.dataset.page || "home";

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && quoted && next === '"') {
      value += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(value.trim());
      value = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (value || row.length) {
        row.push(value.trim());
        rows.push(row);
      }
      row = [];
      value = "";
      if (char === "\r" && next === "\n") i += 1;
    } else {
      value += char;
    }
  }

  if (value || row.length) {
    row.push(value.trim());
    rows.push(row);
  }

  const headers = rows.shift() || [];
  return rows
    .filter((items) => items.some(Boolean))
    .map((items) => Object.fromEntries(headers.map((header, index) => [header.trim(), items[index] || ""])));
}

function toDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  date.setHours(0, 0, 0, 0);
  return date;
}

function isBetween(start, end) {
  if (!start || !end) return false;
  return start <= today && today <= end;
}

function normalizeCourse(row) {
  const featuredType = (row[columns.featured] || "").trim().toUpperCase();

  return {
    visible: (row[columns.visible] || "").trim().toUpperCase() === "Y",
    featured: featuredType === "N" || featuredType === "S",
    featuredType,
    title: row[columns.title] || "",
    organization: row[columns.organization] || "",
    target: row[columns.target] || "",
    format: row[columns.format] || "",
    courseStart: toDate(row[columns.courseStart]),
    courseEnd: toDate(row[columns.courseEnd]),
    sessions: row[columns.sessions] || "",
    time: row[columns.time] || "",
    applyStart: toDate(row[columns.applyStart]),
    applyEnd: toDate(row[columns.applyEnd]),
    applyLink: row[columns.applyLink] || "",
    applyMethod: row[columns.applyMethod] || "",
    summary: row[columns.summary] || "",
    tags: (row[columns.tags] || "").split("/").map((tag) => tag.trim()).filter(Boolean),
    sort: Number(row[columns.sort] || 999)
  };
}

function formatDate(date) {
  if (!date) return "";
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getBadges(course) {
  const badges = [];
  if (course.applyStart && course.applyStart > today) badges.push(["모집예정", "upcoming"]);
  if (isBetween(course.applyStart, course.applyEnd)) badges.push(["모집중", "open"]);
  return badges;
}

function getApplyState(course) {
  if (course.applyStart && course.applyStart > today) {
    return { label: "신청 예정", message: `${formatDate(course.applyStart)}부터 신청할 수 있습니다.` };
  }

  if (course.applyEnd && course.applyEnd < today) {
    return { label: "신청 마감", message: "신청 기간이 마감되었습니다." };
  }

  return { label: "수강 신청", message: "" };
}

function courseCard(course) {
  const badges = getBadges(course);
  const applyState = getApplyState(course);
  const apply =
    applyState.message && applyState.label !== "수강 신청"
      ? `<button class="apply-button muted" type="button" data-message="${applyState.message}">${applyState.label}</button>`
      : course.applyLink
        ? `<a class="apply-button" href="${course.applyLink}" target="_blank" rel="noreferrer">${applyState.label}</a>`
        : course.applyMethod
          ? `<button class="apply-button" type="button" data-message="${course.applyMethod}">${applyState.label}</button>`
          : "";

  return `
    <article class="course-card">
      <div class="badge-row">
        ${badges.map(([label, type]) => `<span class="badge ${type}">${label}</span>`).join("")}
      </div>
      <h3>${course.title}</h3>
      <p class="summary">${course.summary}</p>
      <div class="meta">
        <span>${course.organization} · ${course.target} · ${course.format}</span>
        <span>${formatDate(course.courseStart)} - ${formatDate(course.courseEnd)}</span>
        <span>${course.time} · ${course.sessions}회차</span>
      </div>
      <div class="tag-row">
        ${course.tags.map((tag) => `<span class="tag">${tag}</span>`).join("")}
      </div>
      ${apply}
    </article>
  `;
}

function renderList(id, courses, emptyText) {
  const target = document.querySelector(`#${id}`);
  if (!target) return;
  target.innerHTML = courses.length
    ? courses.map(courseCard).join("")
    : `<div class="empty">${emptyText}</div>`;
}

function renderFeaturedCourse(courses) {
  const target = document.querySelector("#featuredCourse");
  if (!target) return;
  featuredCourses = courses
    .filter((course) => course.featured && (!course.applyEnd || today <= course.applyEnd))
    .sort((a, b) => {
      if (a.featuredType !== b.featuredType) {
        if (a.featuredType === "S") return -1;
        if (b.featuredType === "S") return 1;
      }
      return a.sort - b.sort;
    });

  if (!featuredCourses.length) {
    target.hidden = true;
    target.innerHTML = "";
    return;
  }

  target.hidden = false;
  featuredCourse = featuredCourses[0];
  target.innerHTML = featuredCourses.map((featured, index) => `
    <article class="featured-course-item">
    <span class="featured-course-stamp ${featured.featuredType === "S" ? "special" : ""}">${featured.featuredType === "S" ? "특강" : "신규"}</span>
    <div class="featured-course-copy">
      <h2>${escapeHtml(featured.title)}</h2>
      <p class="featured-course-date">강의 시작 <strong>${formatDate(featured.courseStart)}</strong></p>
    </div>
    <button class="featured-course-link" type="button" data-featured-course>보기</button>
    </article>
  `).join("");
}

function featuredApply(course) {
  const applyState = getApplyState(course);

  if (applyState.message) {
    return `<div class="modal-apply-card"><span>신청 안내</span><button class="apply-button muted" type="button" data-message="${applyState.message}">${applyState.label}</button></div>`;
  }

  if (course.applyLink) {
    return `<div class="modal-apply-card"><a class="apply-button" href="${escapeHtml(course.applyLink)}" target="_blank" rel="noreferrer">${applyState.label}</a></div>`;
  }

  if (course.applyMethod) {
    return `<div class="modal-apply-card"><button class="apply-button" type="button" data-message="${escapeHtml(course.applyMethod)}">${applyState.label}</button></div>`;
  }

  return `<div class="modal-apply-card"><button class="apply-button muted" type="button" disabled>신청 안내 준비 중</button></div>`;
}

function openFeaturedModal(course) {
  document.querySelector("#modalBadges").innerHTML = getBadges(course)
    .map(([label, type]) => `<span class="badge ${type}">${label}</span>`)
    .join("");
  document.querySelector("#modalTitle").textContent = course.title;
  document.querySelector("#modalMeta").innerHTML = `
    <span><strong>기관</strong>${escapeHtml(course.organization)}</span>
    <span><strong>대상</strong>${escapeHtml(course.target)} · ${escapeHtml(course.format)}</span>
    <span><strong>기간</strong>${formatDate(course.courseStart)} - ${formatDate(course.courseEnd)}</span>
    <span><strong>구성</strong>${escapeHtml(course.time)}<br>${escapeHtml(course.sessions)}회차</span>
  `;
  document.querySelector("#modalSummary").textContent = course.summary;
  document.querySelector("#modalTags").innerHTML = course.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("");
  document.querySelector("#modalApply").innerHTML = featuredApply(course);
  document.querySelector("#courseModal").classList.add("is-open");
  document.querySelector("#courseModal").setAttribute("aria-hidden", "false");
}

function courseRow(course, index) {
  return `
    <button class="course-row" type="button" data-course-index="${index}">
      <strong>${escapeHtml(course.title)}</strong>
      <span>${escapeHtml(course.organization)}</span>
      <em>${formatDate(course.courseStart)} - ${formatDate(course.courseEnd)}</em>
    </button>
  `;
}

function renderCompactList(id, courses, emptyText, indexOffset) {
  const target = document.querySelector(`#${id}`);
  if (!target) return;
  target.innerHTML = courses.length
    ? courses.map((course, index) => courseRow(course, index + indexOffset)).join("")
    : `<div class="empty">${emptyText}</div>`;
}

function renderHistory(filter = "") {
  const filteredPast = filter
    ? pastCourses.filter((course) => course.organization === filter).sort(compareByCourseEndDesc)
    : [...pastCourses].sort(compareByCourseEndDesc);
  const archiveCount = document.querySelector("#archiveCount");
  if (archiveCount) archiveCount.textContent = filteredPast.length;

  const indexOffset = document.querySelector("#activeCourses") ? activeCourses.length : 0;
  detailCourses = document.querySelector("#activeCourses") ? [...activeCourses, ...filteredPast] : filteredPast;
  renderCompactList("pastCourses", filteredPast, "조건에 맞는 강의 이력이 없습니다.", indexOffset);
}

function renderHistoryFilter(courses) {
  const filter = document.querySelector("#historyFilter");
  if (!filter) return;
  const organizations = [...new Set(courses.map((course) => course.organization).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "ko")
  );

  filter.innerHTML = `
    <option value="">전체 기관</option>
    ${organizations.map((organization) => `<option value="${escapeHtml(organization)}">${escapeHtml(organization)}</option>`).join("")}
  `;
  renderHistoryPicker(organizations);
}

function renderHistoryPicker(organizations) {
  const filter = document.querySelector("#historyFilter");
  if (!filter) return;
  filter.classList.add("native-history-filter");

  let button = document.querySelector("#historyPickerButton");
  if (!button) {
    button = document.createElement("button");
    button.type = "button";
    button.id = "historyPickerButton";
    button.className = "history-picker-button";
    button.setAttribute("data-history-picker-open", "");
    filter.insertAdjacentElement("afterend", button);
  }
  button.textContent = filter.value || "전체 기관";

  let modal = document.querySelector("#historyPickerModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.className = "modal picker-modal";
    modal.id = "historyPickerModal";
    modal.setAttribute("aria-hidden", "true");
    document.body.appendChild(modal);
  }

  const items = ["", ...organizations];
  modal.innerHTML = `
    <div class="modal-backdrop" data-close-picker></div>
    <article class="modal-panel picker-panel" role="dialog" aria-modal="true" aria-labelledby="historyPickerTitle">
      <button class="modal-close" type="button" aria-label="닫기" data-close-picker>×</button>
      <h3 id="historyPickerTitle">기관 선택</h3>
      <div class="picker-list">
        ${items.map((organization) => `
          <button class="picker-option${filter.value === organization ? " is-selected" : ""}" type="button" data-history-filter-value="${escapeHtml(organization)}">
            ${organization ? escapeHtml(organization) : "전체 기관"}
          </button>
        `).join("")}
      </div>
    </article>
  `;
}

function renderStats(courses, open, active, past) {
  const target = document.querySelector("#stats");
  if (!target) return;
  target.innerHTML = `
    <a class="stat-card" href="#open-section"><span class="stat-open">모집중</span><strong>${open.length}</strong></a>
    <a class="stat-card" href="#active-section"><span class="stat-now">진행중</span><strong>${active.length}</strong></a>
    <a class="stat-card stat-news" href="https://imaimd1308-cell.github.io/sidinol-news/"><span class="stat-news-label">오늘의 뉴스</span><strong>→</strong></a>
  `;
}

function compareBySort(a, b) {
  return a.sort - b.sort || a.title.localeCompare(b.title, "ko");
}

function compareByCourseEndDesc(a, b) {
  return b.courseEnd - a.courseEnd || b.courseStart - a.courseStart || a.title.localeCompare(b.title, "ko");
}

function compareByCourseStartDesc(a, b) {
  return b.courseStart - a.courseStart || a.title.localeCompare(b.title, "ko");
}

function classify(courses) {
  const sorted = [...courses].sort(compareBySort);
  const open = sorted.filter((course) => course.applyEnd && today <= course.applyEnd);
  const active = sorted.filter((course) => isBetween(course.courseStart, course.courseEnd)).sort(compareByCourseStartDesc);
  const past = sorted
    .filter((course) => course.courseEnd && course.courseEnd < today)
    .sort(compareByCourseEndDesc);

  return { open, active, past };
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-message]");
  if (!button) return;
  showNotice(button.dataset.message);
});

const themeAudio = new Audio("./sidinol-theme.mp3");

document.addEventListener("click", async (event) => {
  const button = event.target.closest(".theme-song-play");
  if (!button) return;
  event.preventDefault();

  try {
    if (themeAudio.paused) {
      await themeAudio.play();
      button.classList.add("is-playing");
    } else {
      themeAudio.pause();
      button.classList.remove("is-playing");
    }
  } catch {
    showNotice("음악 파일을 재생하지 못했습니다.");
  }
});

document.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-featured-course]");
  if (!trigger) return;
  const buttons = [...document.querySelectorAll("[data-featured-course]")];
  const course = featuredCourses[buttons.indexOf(trigger)];
  if (!course) return;
  openFeaturedModal(course);
});

document.addEventListener("click", (event) => {
  if (!event.target.closest("[data-news-modal]")) return;
  document.querySelector("#newsModal").classList.add("is-open");
  document.querySelector("#newsModal").setAttribute("aria-hidden", "false");
});

document.addEventListener("click", (event) => {
  const row = event.target.closest("[data-course-index]");
  if (!row) return;

  const course = detailCourses[Number(row.dataset.courseIndex)];
  if (!course) return;

  document.querySelector("#modalTitle").textContent = course.title;
  document.querySelector("#modalMeta").innerHTML = `
    <span>${escapeHtml(course.organization)} · ${escapeHtml(course.target)}</span>
    <span>${formatDate(course.courseStart)} - ${formatDate(course.courseEnd)}</span>
    <span>${escapeHtml(course.time)} · ${escapeHtml(course.sessions)}회차</span>
  `;
  document.querySelector("#modalSummary").textContent = course.summary;
  document.querySelector("#modalTags").innerHTML = course.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("");
  document.querySelector("#courseModal").classList.add("is-open");
  document.querySelector("#courseModal").setAttribute("aria-hidden", "false");
});

document.addEventListener("click", (event) => {
  if (!event.target.closest("[data-close-modal]")) return;
  document.querySelector("#courseModal").classList.remove("is-open");
  document.querySelector("#courseModal").setAttribute("aria-hidden", "true");
});

document.addEventListener("click", (event) => {
  if (!event.target.closest("[data-close-news-modal]")) return;
  document.querySelector("#newsModal").classList.remove("is-open");
  document.querySelector("#newsModal").setAttribute("aria-hidden", "true");
});

document.addEventListener("click", (event) => {
  if (!event.target.closest("[data-history-picker-open]")) return;
  const modal = document.querySelector("#historyPickerModal");
  if (!modal) return;
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
});

document.addEventListener("click", (event) => {
  const option = event.target.closest("[data-history-filter-value]");
  if (!option) return;
  const value = option.dataset.historyFilterValue || "";
  const filter = document.querySelector("#historyFilter");
  const button = document.querySelector("#historyPickerButton");
  const modal = document.querySelector("#historyPickerModal");
  if (filter) filter.value = value;
  if (button) button.textContent = value || "전체 기관";
  renderHistory(value);
  modal?.classList.remove("is-open");
  modal?.setAttribute("aria-hidden", "true");
  renderHistoryPicker([...new Set([...pastCourses, ...activeCourses].map((course) => course.organization).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ko")));
});

document.addEventListener("click", (event) => {
  if (!event.target.closest("[data-close-picker]")) return;
  document.querySelector("#historyPickerModal")?.classList.remove("is-open");
  document.querySelector("#historyPickerModal")?.setAttribute("aria-hidden", "true");
});

document.addEventListener("click", (event) => {
  if (!event.target.closest("[data-close-notice]")) return;
  document.querySelector("#noticeModal")?.classList.remove("is-open");
  document.querySelector("#noticeModal")?.setAttribute("aria-hidden", "true");
});

document.querySelector("#historyFilter")?.addEventListener("change", (event) => {
  renderHistory(event.target.value);
});

function showNotice(message, title = "안내") {
  let modal = document.querySelector("#noticeModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.className = "modal notice-modal";
    modal.id = "noticeModal";
    modal.setAttribute("aria-hidden", "true");
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="modal-backdrop" data-close-notice></div>
    <article class="modal-panel notice-panel" role="dialog" aria-modal="true" aria-labelledby="noticeTitle">
      <button class="modal-close" type="button" aria-label="닫기" data-close-notice>×</button>
      <h3 id="noticeTitle">${escapeHtml(title)}</h3>
      <p>${escapeHtml(message)}</p>
      <button class="apply-button" type="button" data-close-notice>확인</button>
    </article>
  `;
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
}

async function init() {
  try {
    const response = await fetch(`${SHEET_CSV_URL}&v=${Date.now()}`);
    const rows = parseCsv(await response.text());
    const courses = rows.map(normalizeCourse).filter((course) => course.visible);
    const { open, active, past } = classify(courses);
    activeCourses = active;
    pastCourses = past;

    if (pageType === "history") {
      detailCourses = pastCourses;
      renderHistoryFilter(courses);
      renderHistory();
      return;
    }

    detailCourses = activeCourses;
    renderFeaturedCourse(courses);
    renderStats(courses, open, active, past);
    renderList("openCourses", open, "현재 신청 가능한 강의가 없습니다.");
    renderCompactList("activeCourses", active, "현재 진행 중인 강의가 없습니다.", 0);
  } catch (error) {
    const fallback = document.querySelector("#stats") || document.querySelector("#pastCourses");
    if (fallback) fallback.innerHTML = `<div class="empty">구글시트 데이터를 불러오지 못했습니다.</div>`;
  }
}

init();
