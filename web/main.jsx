import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Boxes,
  PackageOpen,
  Layers3,
  Palette,
  History,
  Settings2,
  ChevronDown,
  ArrowRight,
  FolderOpen,
  Download,
  GitBranch,
  Search,
  Check,
  AlertTriangle,
  CircleCheck,
  Plug,
  ShieldCheck,
  FileCode2,
  X,
  RotateCcw,
  Globe2,
  ChevronRight,
  Menu,
  ScanLine,
  TriangleAlert,
  Figma,
  Upload,
  Copy,
} from "lucide-react";
import { draft } from "../core/draft.js";
import { impact } from "../core/impact.js";
import { compareFigma, hex, contrast } from "../core/colors.js";
import { example, gather, github, download } from "./files.js";
import figmaSample from "../example/figma.json";
import "./style.css";
const pages = [
  ["review", "변경 검토", "Review", ScanLine],
  ["tokens", "디자인 토큰", "Design tokens", Palette],
  ["components", "컴포넌트", "Components", Boxes],
  ["issues", "코드 점검", "Findings", TriangleAlert],
  ["figma", "Figma 비교", "Figma compare", Figma],
  ["history", "분석 기록", "History", History],
  ["plugins", "플러그인 연결", "Connect tools", Plug],
  ["account", "계정 및 요금제", "Account", Settings2],
];
const go = (p) => {
  location.hash = p;
  window.scrollTo(0, 0);
};
function local(key, def) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? def;
  } catch {
    return def;
  }
}
function save(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
}
const short = (s) => s?.split("/").pop() ?? "";
const fmt = (v) => (v == null ? "—" : v.toFixed(2));
function App() {
  const [en, language] = useState(
    local("dsr.lang", !navigator.language.startsWith("ko")),
  );
  const t = (ko, eng) => (en ? eng : ko);
  const [page, setPage] = useState(location.hash.slice(1) || "review"),
    [menu, setMenu] = useState(false);
  const [r, report] = useState(null),
    [busy, wait] = useState(true),
    [name, setName] = useState("Orbit Shop"),
    [sample, isSample] = useState(true);
  const [token, choose] = useState(""),
    [color, setColor] = useState("#ADA2FF"),
    [filter, setFilter] = useState(""),
    [modal, dialog] = useState(false);
  const [msg, notify] = useState(""),
    [fig, setFig] = useState(null),
    [repo, url] = useState(""),
    [tab, setTab] = useState("checks");
  const [runs, store] = useState(local("dsr.history", [])),
    [acct, session] = useState({}),
    [working, setWorking] = useState(false);
  const timer = useRef(),
    folder = useRef(),
    upload = useRef(),
    variables = useRef(),
    worker = useRef();
  const p = pages.find((q) => q[0] === page) || pages[0];
  function toast(s) {
    notify(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => notify(""), 5200);
  }
  function fail(e) {
    wait(false);
    toast(
      e.message === "limit"
        ? t(
            "분석 한도를 초과했어요. 소스 폴더만 선택해 주세요.",
            "Limit reached. Select a smaller source folder.",
          )
        : t(
            "불러올 수 없어요. 저장소 공개 여부와 지원 파일 형식을 확인해 주세요.",
            "Could not load. Check public access and file format.",
          ),
    );
  }
  function pick(k, c = "#ADA2FF") {
    choose(k);
    setColor(c);
    setTab("checks");
  }
  function saveRuns(items) {
    store(items);
    save("dsr.history", items);
  }
  async function openProject(source, demo = false) {
    wait(true);
    try {
      const [n, files] = await source;
      notify("");
      if (!Object.keys(files).length) throw Error("empty");
      worker.current?.terminate();
      const w = new Worker(new URL("./worker.js", import.meta.url), {
        type: "module",
      });
      worker.current = w;
      w.onerror = () => fail(Error("worker"));
      w.onmessage = ({ data }) => {
        w.terminate();
        if (!data.report?.files) return fail(Error("empty"));
        const rr = data.report;
        report(rr);
        setName(n);
        isSample(demo);
        setFig(demo ? figmaSample : null);
        const keys = Object.keys(rr.tokens);
        const k =
          keys.find((x) => x === "--color-brand" || x === "--brand") ??
          keys.find((x) => rr.pairs.some((p) => (p.fg + p.bg).includes(x))) ??
          keys[0];
        pick(k ?? "", demo ? "#ADA2FF" : rr.tokens[k] || "#ADA2FF");
        wait(false);
        dialog(false);
        setFilter("");
        if (!demo) {
          saveRuns(
            [
              {
                time: Date.now(),
                name: n,
                files: rr.files,
                issues: rr.issues.length,
                tokens: keys.length,
                rate: rr.tokenRate,
              },
              ...local("dsr.history", []),
            ].slice(0, 100),
          );
          go(keys.length ? "review" : "components");
        }
      };
      w.postMessage(files);
    } catch (e) {
      fail(e);
    }
  }
  useEffect(() => {
    openProject(["Orbit Shop", example], true);
    const update = () => {
      setPage(location.hash.slice(1) || "review");
      setFilter("");
      setMenu(false);
    };
    const key = (e) => {
      if (e.key === "Escape") {
        dialog(false);
        setMenu(false);
      }
    };
    window.addEventListener("hashchange", update);
    window.addEventListener("keydown", key);
    fetch("/api/account")
      .then((r) => r.json())
      .then(session)
      .catch(() => {});
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "ko";
    save("dsr.lang", en);
  }, [en]);
  const simulation = useMemo(
    () => (r && token && hex(color) ? impact(r, token, color) : null),
    [r, token, color],
  );
  const figma = useMemo(() => (fig && r ? compareFigma(r, fig) : []), [r, fig]);
  const matches = (x) => x.toLowerCase().includes(filter.trim().toLowerCase());
  const tokens = Object.entries(r?.tokens ?? {});
  const x = simulation,
    risks = x?.checks.filter((c) => c.now != null && c.now < 4.5) ?? [];
  const badge = (label, cls = "") => (
    <span className={"badge " + cls}>{label}</span>
  );
  const empty = (s) => <div className="empty">{s}</div>;
  const search = (
    <label className="search">
      <Search size={16} />
      <input
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder={t("이름 또는 파일 검색", "Search name or file")}
      />
    </label>
  );
  const colorDot = (v) => (
    <i className="dot" style={{ backgroundColor: v || "transparent" }} />
  );
  const labels = {
    literal: t("직접 지정한 색상", "Hardcoded color"),
    contrast: t("명암비 확인", "Check contrast"),
    drift: t("불일치", "Different"),
    match: t("일치", "Match"),
    unknown: t("미확인", "Unknown"),
    missing: t("코드에 없음", "Missing"),
    ambiguous: t("중복 이름", "Ambiguous"),
    new: t("새 위험", "New risk"),
    risk: t("확인 필요", "Review"),
    existing: t("기존 위험", "Existing risk"),
    fixed: t("개선", "Fixed"),
    pass: t("충족", "Pass"),
  };
  function saveReport() {
    const clean = {
      files: r.files,
      tokens: r.tokens,
      components: r.components,
      issues: r.issues,
      tokenReferencePercent: r.tokenRate,
      warnings: r.warnings,
    };
    download(
      "design-system-studio.json",
      JSON.stringify(
        {
          project: name,
          scan: clean,
          proposal: x,
          figma,
          scope: "Static evidence only. Review runtime styles separately.",
        },
        null,
        2,
      ),
    );
  }
  function preview(before) {
    const c = x.checks.find((v) => v.text && v.background);
    const fg = before ? "#ffffff" : (c?.text ?? "#ffffff"),
      bg = before ? r.tokens["--color-action"] : (c?.background ?? x.to);
    const ratio = contrast(fg, bg),
      risk = ratio != null && ratio < 4.5;
    return (
      <div className="sampleCard">
        <div className="row">
          <b>{before ? t("현재", "Current") : t("변경안", "Proposed")}</b>
          <code>{bg}</code>
        </div>
        <div className="stage">
          <span style={{ background: bg, color: fg }}>
            {t("결제하기", "Place order")}
            <ArrowRight size={15} />
          </span>
        </div>
        <div className={"between " + (risk ? "bad" : "good")}>
          {risk ? <AlertTriangle size={15} /> : <CircleCheck size={15} />}
          <b>{fmt(ratio)} : 1</b>
          <small>
            {risk
              ? t("기준 미달", "Below target")
              : t("기준 충족", "Meets target")}
          </small>
        </div>
      </div>
    );
  }
  async function bill(action, plan) {
    setWorking(true);
    try {
      const response = await fetch("/api/account?action=" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan,
          runs:
            action === "summary"
              ? runs
                  .slice(0, acct.plan === "team" ? 100 : 10)
                  .reverse()
                  .map(({ time, issues, files }) => ({ time, issues, files }))
              : undefined,
        }),
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      if (result.csv) download("review-history.csv", result.csv, "text/csv");
      else if (result.url) location.assign(result.url);
      else if (result.error)
        toast(
          t(
            "진행 중인 결제를 먼저 마쳐 주세요.",
            "A checkout is already pending.",
          ),
        );
      else location.reload();
    } catch {
      toast(t("계정 연결을 확인해 주세요.", "Check the account connection."));
    }
    setWorking(false);
  }
  const endpoint = location.origin + "/api/mcp";
  return (
    <>
      <aside className={menu ? "open" : ""}>
        <a href="#review" className="brand">
          <img src="/studio-icon.png" width="36" height="36" style={{ borderRadius: 9 }} alt="" />
          <span>
            Design System
            <br />
            Studio
          </span>
        </a>
        <button className="project" onClick={() => dialog(true)}>
          <div className="projectIcon">
            <Layers3 size={17} />
          </div>
          <div>
            <b>{name}</b>
            <small>
              {sample
                ? t("예제 프로젝트", "Sample project")
                : t("브라우저 분석", "Browser analysis")}
            </small>
          </div>
          <ChevronDown size={15} />
        </button>
        <nav>
          {pages
            .filter((v) => v[0] !== "account" || acct.auth)
            .map(([key, ko, english, Icon], i) => (
              <React.Fragment key={key}>
                {i === 0 || i === 6 ? (
                  <small className="section">
                    {i === 0
                      ? t("워크스페이스", "Workspace")
                      : t("관리", "Settings")}
                  </small>
                ) : null}
                <a
                  href={"#" + key}
                  onClick={() => setMenu(false)}
                  aria-current={key === p[0] ? "page" : undefined}
                >
                  <Icon size={17} />
                  {t(ko, english)}
                  {key === "issues" && r ? (
                    <small>{r.issues.length}</small>
                  ) : null}
                </a>
              </React.Fragment>
            ))}
        </nav>
        <div className="local">
          <ShieldCheck size={18} />
          <div>
            <b>{t("브라우저에서 분석", "Local by default")}</b>
            <small>
              {t(
                "폴더의 소스는 서버로 전송하지 않아요.",
                "Selected files stay in this browser.",
              )}
            </small>
          </div>
        </div>
      </aside>
      {menu && <div className="shade" onClick={() => setMenu(false)} />}
      <main>
        <header>
          <div className="line">
            <button
              className="plain mobile"
              aria-label="Menu"
              onClick={() => setMenu(true)}
            >
              <Menu size={21} />
            </button>
            <span className="crumb">Studio Workspace</span>
            <ChevronRight className="crumb" size={13} />
            <b>{t(p[1], p[2])}</b>
            {badge("Beta", "purple")}
          </div>
          <div className="line">
            <button className="plain" onClick={() => language(!en)}>
              <Globe2 size={16} />
              {en ? "한국어" : "EN"}
            </button>
            <button className="primary" onClick={() => dialog(true)}>
              <FolderOpen size={16} />
              {t("프로젝트 열기", "Open project")}
            </button>
          </div>
        </header>
        {!r ? (
          <div className="empty">
            {busy
              ? t("분석 중…", "Analyzing…")
              : t("다시 열어 주세요.", "Try opening a project again.")}
          </div>
        ) : (
          <div className="body">
            <div className="title">
              <div>
                <h1>{t(p[1], p[2])}</h1>
                <p>
                  {sample ? t("예제 쇼핑몰", "Sample store") + " · " : ""}
                  {name} · {r.files}
                  {t("개 파일", " files")}
                </p>
              </div>
              <button className="secondary" onClick={saveReport}>
                <Download size={16} />
                {t("보고서 저장", "Export report")}
              </button>
            </div>
            {p[0] === "review" && (
              <>
                <div className="stats">
                  {[
                    [
                      Palette,
                      t("색상 토큰", "Color tokens"),
                      tokens.length,
                      "tokens",
                    ],
                    [
                      Boxes,
                      t("컴포넌트 후보", "Components"),
                      r.components.length,
                      "components",
                    ],
                    [
                      GitBranch,
                      t("영향 후보 파일", "Affected files"),
                      x?.paths.length ?? "—",
                      "paths",
                    ],
                    [
                      TriangleAlert,
                      t("명암비 위험", "Contrast risks"),
                      x?.checks.some((c) => c.now != null) ? risks.length : "—",
                      "checks",
                    ],
                  ].map(([Icon, label, value, target], i) => (
                    <button
                      className={"stat s" + i}
                      key={label}
                      onClick={() => {
                        if (i < 2) go(target);
                        else {
                          setTab(target);
                          document
                            .getElementById("results")
                            ?.scrollIntoView({ behavior: "smooth" });
                        }
                      }}
                    >
                      <i>
                        <Icon size={19} />
                      </i>
                      <span>
                        {label}
                        <b>{value}</b>
                      </span>
                      <ChevronRight size={15} />
                    </button>
                  ))}
                </div>
                {tokens.length ? (
                  <>
                    <div className="panel editor">
                      <div className="settings">
                        <h2>
                          {t("색상 변경 시뮬레이션", "Simulate a color change")}
                        </h2>
                        <label>
                          {t("디자인 토큰", "Design token")}
                          <select
                            value={token}
                            onChange={(e) =>
                              pick(
                                e.target.value,
                                r.tokens[e.target.value] ?? "#ADA2FF",
                              )
                            }
                          >
                            {tokens.map(([k]) => (
                              <option key={k}>{k}</option>
                            ))}
                          </select>
                        </label>
                        <div className="line colorline">
                          <label>
                            {t("현재 값", "Original")}
                            <div className="field">
                              {colorDot(r.tokens[token])}
                              {r.tokens[token] ?? "—"}
                            </div>
                          </label>
                          <ArrowRight size={16} />
                          <label>
                            {t("변경할 값", "Proposal")}
                            <div className="field">
                              <input
                                aria-label="Color"
                                type="color"
                                value={hex(color) || "#000000"}
                                onChange={(e) =>
                                  setColor(e.target.value.toUpperCase())
                                }
                              />
                              <input
                                aria-label="Hex"
                                maxLength={7}
                                value={color}
                                onChange={(e) =>
                                  setColor(e.target.value.toUpperCase())
                                }
                              />
                            </div>
                          </label>
                        </div>
                        <div className="line swatches">
                          {[
                            "#ADA2FF",
                            "#6348DF",
                            "#1C846F",
                            "#E98648",
                            "#222740",
                          ].map((v) => (
                            <button
                              key={v}
                              aria-label={v}
                              style={{ background: v }}
                              onClick={() => setColor(v)}
                            >
                              {color === v && <Check size={14} />}
                            </button>
                          ))}
                          <button
                            className="plain"
                            onClick={() =>
                              setColor(r.tokens[token] ?? "#ADA2FF")
                            }
                          >
                            <RotateCcw size={13} />
                            {t("초기화", "Reset")}
                          </button>
                        </div>
                      </div>
                      {!x ? (
                        empty(
                          t(
                            "HEX 색상 코드를 확인해 주세요.",
                            "Enter a valid hex color.",
                          ),
                        )
                      ) : sample &&
                        ["--color-brand", "--color-action"].includes(token) ? (
                        <div className="preview">
                          <div className="between">
                            <h3>
                              {t("결제 버튼 미리보기", "Checkout button")}
                            </h3>
                            <small>Button.tsx</small>
                          </div>
                          <div className="two">
                            {preview(true)}
                            {preview(false)}
                          </div>
                        </div>
                      ) : (
                        <div className="preview">
                          <h3>{t("색상 비교", "Color comparison")}</h3>
                          <div className="two">
                            {[x.from, x.to].map((v, i) => (
                              <div className="sampleCard" key={i}>
                                <div className="row">
                                  <b>
                                    {i
                                      ? t("변경안", "Proposed")
                                      : t("현재", "Current")}
                                  </b>
                                  <code>{v || "—"}</code>
                                </div>
                                <div
                                  className="stage"
                                  style={{ background: v || "#eceef4" }}
                                />
                              </div>
                            ))}
                          </div>
                          <small>
                            {t(
                              "실제 화면은 해당 프로젝트에서 확인하세요.",
                              "Verify the rendered result in the app.",
                            )}
                          </small>
                        </div>
                      )}
                    </div>
                    {x && (
                      <div className="panel" id="results">
                        <div className="tabs">
                          {[
                            [
                              "checks",
                              t("명암비 검사", "Contrast"),
                              x.checks.length,
                            ],
                            [
                              "paths",
                              t("영향 경로", "Impact paths"),
                              x.paths.length,
                            ],
                            [
                              "refs",
                              t("직접 참조", "References"),
                              x.direct.length,
                            ],
                          ].map(([k, l, n]) => (
                            <button
                              key={k}
                              aria-pressed={k === tab}
                              onClick={() => setTab(k)}
                            >
                              {l} <span>{n}</span>
                            </button>
                          ))}
                        </div>
                        {tab === "checks" && (
                          <>
                            {x.checks.length ? (
                              <>
                                <div className="item measures label">
                                  <span>{t("사용 위치", "Location")}</span>
                                  <span>{t("변경 전", "Before")}</span>
                                  <span>{t("변경 후", "After")}</span>
                                  <span>{t("판정", "Status")}</span>
                                </div>
                                {x.checks.map((c, i) => (
                                  <div className="item measures" key={i}>
                                    <div>
                                      <b title={c.file}>
                                        {short(c.file)}:{c.line}
                                      </b>
                                      <small>{c.label}</small>
                                    </div>
                                    <code>{fmt(c.before)}</code>
                                    <code>{fmt(c.now)}</code>
                                    {badge(
                                      labels[c.status],
                                      ["fixed", "pass"].includes(c.status)
                                        ? "green"
                                        : c.status === "unknown"
                                          ? ""
                                          : "orange",
                                    )}
                                  </div>
                                ))}
                              </>
                            ) : (
                              empty(
                                t(
                                  "같은 선언에서 계산할 글자와 배경 쌍이 없어요. 영향 경로를 확인해 주세요.",
                                  "No measurable foreground + background pairs in the same rule. Check impact paths.",
                                ),
                              )
                            )}
                          </>
                        )}
                        {tab === "paths" &&
                          (x.paths.length
                            ? x.paths.map((path) => (
                                <div className="item" key={path.at(-1)}>
                                  <GitBranch size={16} />
                                  <code>{path.join(" → ")}</code>
                                </div>
                              ))
                            : empty(
                                t(
                                  "관련 파일을 찾지 못했어요.",
                                  "No candidates found.",
                                ),
                              ))}
                        {tab === "refs" &&
                          (x.direct.length
                            ? x.direct.map((v, i) => (
                                <div className="item" key={i}>
                                  <code>
                                    {v.file}:{v.line}
                                  </code>
                                  <small>
                                    {v.key} · {v.prop}
                                  </small>
                                </div>
                              ))
                            : empty(
                                t(
                                  "직접 참조가 없어요.",
                                  "No direct references.",
                                ),
                              ))}
                        <p className="foot">
                          {t(
                            "일반 텍스트 기준 4.5:1 · 정적 분석 결과예요. 상속, 테마, 동적 상태는 브라우저에서 확인하세요.",
                            "Ordinary text target 4.5:1 · Verify inherited, themed and dynamic styles in a browser.",
                          )}
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  empty(
                    t(
                      "색상 변수가 없어요. :root 또는 @theme 정의가 있는 CSS를 추가하세요.",
                      "Include CSS with :root or @theme colors.",
                    ),
                  )
                )}
              </>
            )}
            {p[0] === "tokens" && (
              <>
                {Object.keys(draft(r).color).length > 0 && (
                  <div className="panel pad">
                    <h2>{t("색상 토큰 초안", "Starter color tokens")}</h2>
                    <p>
                      {t(
                        "기존 토큰과 일치하지 않는 직접 입력 색상에서 초안을 만듭니다. 적용 전에 용도와 이름을 확인하세요.",
                        "Collect literal colors without a matching token. Check the intent and names before adoption.",
                      )}
                    </p>
                    <button
                      className="secondary"
                      onClick={() =>
                        download(
                          "draft.tokens.json",
                          JSON.stringify(draft(r), null, 2),
                        )
                      }
                    >
                      <Download size={16} />
                      {t("토큰 초안 저장", "Export draft")}
                    </button>
                  </div>
                )}
                {search}
                <div className="panel">
                  {tokens
                    .filter(([k, v]) => matches(k + v))
                    .map(([k, v]) => (
                      <button
                        className="item link"
                        key={k}
                        onClick={() => {
                          pick(k, v ?? "#ADA2FF");
                          go("review");
                        }}
                      >
                        {colorDot(v)}
                        <div>
                          <b>{k}</b>
                          <small>
                            {r.origins[k].file}:{r.origins[k].line}
                          </small>
                        </div>
                        <code>{v ?? "—"}</code>
                        <ChevronRight size={15} />
                      </button>
                    ))}
                  {!tokens.filter(([k, v]) => matches(k + v)).length &&
                    empty(t("토큰이 없어요.", "No tokens."))}
                </div>
              </>
            )}
            {p[0] === "components" && (
              <>
                {search}
                <div className="panel">
                  {r.components
                    .filter((c) => matches(c.name + c.file))
                    .map((c, i) => (
                      <details key={i}>
                        <summary>
                          <b>{c.name}</b>
                          <small>
                            {c.file}:{c.line}
                          </small>
                        </summary>
                        {r.edges
                          .filter((e) => e.to === c.file && !e.story)
                          .map((e, j) => (
                            <div className="item" key={j}>
                              <FileCode2 size={15} />
                              {e.from}
                            </div>
                          ))}
                        {!r.edges.some((e) => e.to === c.file) &&
                          empty(
                            t("가져오는 파일이 없어요.", "No importing files."),
                          )}
                      </details>
                    ))}
                  {!r.components.some((c) => matches(c.name + c.file)) &&
                    empty(
                      t("내보낸 컴포넌트가 없어요.", "No exported components."),
                    )}
                </div>
              </>
            )}
            {p[0] === "issues" && (
              <>
                <div className="panel pad">
                  <h2>
                    {t("색상 토큰 참조 비율", "Color token reference share")} ·{" "}
                    {r.tokenRate ?? "—"}
                    {r.tokenRate != null ? "%" : ""}
                  </h2>
                  <p>
                    {t(
                      "확인된 색상 변수 참조 수 ÷ (변수 참조 수 + 직접 입력한 HEX 수). 전체 규칙 준수율과는 다릅니다.",
                      "Known variable references divided by known references plus literal hex values. This is a partial indicator.",
                    )}
                  </p>
                </div>
                {search}
                <div className="panel">
                  {r.issues
                    .filter((v) => matches(v.file + v.value))
                    .map((v, i) => (
                      <div className="item" key={i}>
                        {badge(labels[v.kind], "orange")}
                        <div>
                          <b>{v.value}</b>
                          <small>
                            {v.file}:{v.line}
                          </small>
                        </div>
                      </div>
                    ))}
                  {!r.issues.some((v) => matches(v.file + v.value)) &&
                    empty(t("발견된 항목이 없어요.", "No findings."))}
                </div>
                <details className="panel">
                  <summary>
                    {t("분석 범위 경고", "Analysis warnings")} ·{" "}
                    {r.warnings.length}
                  </summary>
                  {r.warnings.map((w, i) => (
                    <div className="item" key={i}>
                      {w}
                    </div>
                  ))}
                </details>
              </>
            )}
            {p[0] === "figma" && (
              <div className="panel pad">
                <h2>
                  {t("Figma 변수와 코드 비교", "Compare Figma with code")}
                </h2>
                <p>
                  {t(
                    "아래 ZIP을 풀고 Figma 데스크톱의 Plugins → Development → Import plugin from manifest에서 manifest.json을 선택하세요. 내보낸 색상 변수 또는 디자인 토큰 JSON을 불러오세요. 이름과 모드별로 CSS의 기본값과 비교합니다.",
                    "Extract the ZIP, then select its manifest.json in Figma Desktop under Plugins → Development → Import plugin from manifest. Export local variables and load the JSON here. Each mode is compared against the default CSS values.",
                  )}
                </p>
                <div className="line wrap">
                  <a className="secondary" href="/figma-export.zip" download>
                    <Download size={16} />
                    {t("Figma 내보내기 도구", "Figma exporter")}
                  </a>
                  <button
                    className="primary"
                    onClick={() => variables.current.click()}
                  >
                    <Upload size={16} />
                    JSON {t("불러오기", "import")}
                  </button>
                </div>
                <input
                  hidden
                  type="file"
                  ref={variables}
                  accept=".json"
                  onChange={async (e) => {
                    const f = e.target.files[0];
                    e.target.value = "";
                    if (!f) return;
                    try {
                      if (f.size > 5000000) throw Error();
                      const json = JSON.parse(await f.text());
                      if (!compareFigma(r, json).length) throw Error();
                      setFig(json);
                      toast(f.name);
                    } catch {
                      toast(
                        t(
                          "지원하는 색상 변수가 없어요.",
                          "No supported color variables.",
                        ),
                      );
                    }
                  }}
                />
                <p>
                  {fig === figmaSample
                    ? t("예제 Figma 데이터", "Sample Figma data")
                    : ""}
                </p>
                {figma.map((v, i) => (
                  <div className="item wrap" key={i}>
                    <div>
                      <b>{v.name}</b>
                      <small>{v.mode}</small>
                    </div>
                    <code>
                      Figma {v.figma ?? "—"} · CSS {v.code ?? "—"}
                    </code>
                    {badge(
                      labels[v.status],
                      v.status === "match" ? "green" : "orange",
                    )}
                  </div>
                ))}
              </div>
            )}
            {p[0] === "history" && (
              <div className="panel pad">
                <h2>
                  {t("이 브라우저에 저장된 기록", "Saved in this browser")}
                </h2>
                <p>
                  {t(
                    "예제는 제외하며 최근 100회의 프로젝트명과 집계 수치만 저장합니다.",
                    "Only names and counts for the last 100 scans. Samples excluded.",
                  )}
                </p>
                {runs.length ? (
                  <>
                    <button
                      className="secondary"
                      onClick={() => {
                        if (
                          confirm(
                            t("로컬 기록을 지울까요?", "Clear local history?"),
                          )
                        )
                          saveRuns([]);
                      }}
                    >
                      {t("기록 지우기", "Clear history")}
                    </button>
                    {runs.map((v, i) => (
                      <div className="item wrap" key={i}>
                        <div>
                          <b>{v.name}</b>
                          <small>{new Date(v.time).toLocaleString()}</small>
                        </div>
                        <span>
                          {v.files}
                          {t("개 파일", " files")} · {v.tokens}
                          {t("개 토큰", " tokens")} · {v.issues}
                          {t("개 항목", " findings")}
                        </span>
                      </div>
                    ))}
                  </>
                ) : (
                  empty(
                    t(
                      "프로젝트를 열면 분석 내역이 여기에 표시돼요.",
                      "Open a project to start a history.",
                    ),
                  )
                )}
              </div>
            )}
            {p[0] === "plugins" && (
              <div className="panel pad">
                <h2>ChatGPT · Codex · Claude</h2>
                <p>
                  {t(
                    "파일 검토용 ZIP과 원격 MCP 포함 ZIP 중에서 선택하세요. MCP 주소를 직접 연결할 수도 있어요. 외부 서버에는 공유가 허용된 코드 조각만 보내세요.",
                    "Choose the skill ZIP or the remote MCP version. You can also connect using the HTTPS URL. Send only snippets approved for sharing.",
                  )}
                </p>
                <div className="line wrap">
                  <a
                    className="primary"
                    download
                    href="/design-system-studio.zip"
                  >
                    <Download size={16} /> {t("플러그인 ZIP", "Plugin ZIP")}
                  </a>
                  <a
                    className="secondary"
                    download
                    href="/design-system-studio-mcp.zip"
                  >
                    <Download size={16} />
                    MCP ZIP
                  </a>
                  <button
                    className="secondary"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(endpoint);
                        toast(t("주소를 복사했어요.", "Address copied."));
                      } catch {
                        toast(endpoint);
                      }
                    }}
                  >
                    <Copy size={15} /> MCP URL
                  </button>
                </div>
                <pre>{endpoint}</pre>
                <p>
                  {t(
                    "ChatGPT 웹에서 ZIP 추가 메뉴가 보이면 파일을 선택하세요. 로컬 분석은 아래 Node.js 패키지를 풀어 프로젝트 폴더를 지정하세요.",
                    "On ChatGPT web, use Add ZIP file if available. For local checks, extract the Node.js package and pass your source folder.",
                  )}
                </p>
                <a className="secondary" download href="/review-local.zip">
                  <Download size={16} />
                  {t("로컬 MCP · Node 24", "Local MCP · Node 24")}
                </a>
                <pre>node /path/to/review-mcp.cjs /path/to/project</pre>
                <h2>GitHub Actions</h2>
                <p>
                  {t(
                    "압축을 풀고 .github 폴더의 두 파일을 대상 저장소 기본 브랜치에 추가하세요. 다음 PR부터 변경 전후를 분석합니다. 동명 파일은 먼저 비교하세요.",
                    "Extract both .github files into your default branch to review upcoming PRs. Check existing files first.",
                  )}
                </p>
                <a className="secondary" download href="/pr-review.zip">
                  <Download size={16} />
                  {t("자동 리뷰 워크플로", "Review workflow")}
                </a>
                <p>
                  <a href="/privacy.html">
                    {t("데이터 처리 안내", "Data handling")}
                  </a>
                </p>
              </div>
            )}
            {p[0] === "account" && (
              <div className="panel pad">
                <h2>
                  {acct.login || t("공개 베타", "Public beta")} ·{" "}
                  {acct.plan || "free"}
                </h2>
                <p>
                  {t(
                    "기본 분석은 무료예요. 로컬 파일을 열면 이 브라우저에서만 분석됩니다.",
                    "Core reviews are free. Local files are processed in this browser.",
                  )}
                </p>
                {acct.auth && !acct.login && (
                  <a className="secondary" href="/api/account?action=login">
                    GitHub {t("로그인", "login")}
                  </a>
                )}
                {acct.login && (
                  <button className="plain" onClick={() => bill("logout")}>
                    {t("로그아웃", "Sign out")}
                  </button>
                )}
                {!acct.enabled ? (
                  <p>
                    {t(
                      "이 배포에서는 구독 결제가 비활성화돼 있어요.",
                      "Subscription billing is disabled on this deployment.",
                    )}
                  </p>
                ) : (
                  acct.login && (
                    <>
                      <p>
                        {acct.mode === "test" ? "Stripe TEST · " : ""}
                        {t(
                          "활성 구독은 최근 분석 통계의 CSV 내보내기를 제공합니다. 실제 금액은 Stripe에서 확인하세요.",
                          "Subscriptions enable CSV trend exports. Review the current price in Stripe.",
                        )}
                      </p>
                      <div className="line wrap">
                        {acct.plan === "free" ? (
                          ["pro", "team"].map((v) => (
                            <button
                              key={v}
                              disabled={working}
                              className="secondary"
                              onClick={() => bill("checkout", v)}
                            >
                              {v} · {v === "pro" ? 10 : 100} {t("회", "runs")}
                            </button>
                          ))
                        ) : (
                          <>
                            <button
                              className="secondary"
                              disabled={working}
                              onClick={() => bill("portal")}
                            >
                              Stripe {t("관리", "portal")}
                            </button>
                            <button
                              disabled={working || runs.length < 2}
                              className="primary"
                              onClick={() => bill("summary")}
                            >
                              CSV
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )
                )}
                <p>
                  <a href="/privacy.html">
                    {t("데이터 처리 안내", "Data handling")}
                  </a>
                </p>
              </div>
            )}
            <footer>
              Design System Studio{" "}
              <a href="/support.html">{t("지원", "Help")}</a>
              <a href="/privacy.html">{t("개인정보 안내", "Privacy")}</a>
            </footer>
          </div>
        )}
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) dialog(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Project"
            className="modal"
          >
            <div className="between">
              <h2>{t("프로젝트 열기", "Open project")}</h2>
              <button
                className="plain"
                aria-label="Close"
                onClick={() => dialog(false)}
              >
                <X size={20} />
              </button>
            </div>
            <p>
              {t(
                "React · CSS · 토큰 JSON을 로컬에서 분석합니다. 최대 2,500개 파일, 총 24MB.",
                "React, CSS and tokens.json · Up to 2,500 source files, 24 MB total.",
              )}
            </p>
            <input
              ref={folder}
              type="file"
              multiple
              webkitdirectory=""
              hidden
              onChange={(e) => {
                if (e.target.files.length) openProject(gather(e.target.files));
                e.target.value = "";
              }}
            />
            <input
              ref={upload}
              type="file"
              multiple
              hidden
              accept=".css,.ts,.tsx,.jsx,.js,.json,.zip"
              onChange={(e) => {
                if (e.target.files.length) openProject(gather(e.target.files));
                e.target.value = "";
              }}
            />
            <div className="two">
              <button
                disabled={busy}
                className="drop"
                onClick={() => folder.current.click()}
              >
                <FolderOpen />
                {t("폴더 선택", "Select folder")}
              </button>
              <button
                className="drop"
                disabled={busy}
                onClick={() => upload.current.click()}
              >
                <PackageOpen />
                {t("파일 또는 ZIP", "Files or ZIP")}
              </button>
            </div>
            <label>
              {t("공개 GitHub 저장소", "Public GitHub repository")}
              <div className="line">
                <input
                  className="repo"
                  value={repo}
                  onChange={(e) => url(e.target.value)}
                  placeholder="owner/repository"
                />
                <button
                  disabled={busy || !repo}
                  className="primary"
                  onClick={() => openProject(github(repo))}
                >
                  {t("분석", "Scan")}
                </button>
              </div>
            </label>
            <p>
              {t(
                "공개 저장소는 소스 파일 500개까지 지원해요. 큰 프로젝트는 로컬 폴더를 사용하세요.",
                "Public repos up to 500 source files. Use a folder for larger projects.",
              )}
            </p>
            <button
              disabled={busy}
              className="plain"
              onClick={() => {
                openProject(["Orbit Shop", example], true);
                go("review");
              }}
            >
              <RotateCcw size={14} />
              {t("예제 프로젝트로 돌아가기", "Reset to sample")}
            </button>
          </div>
        </div>
      )}
      {(busy || msg) && (
        <div className="toast" role="status">
          {busy ? t("프로젝트 분석 중…", "Analyzing project…") : msg}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
