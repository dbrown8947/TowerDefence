"use strict";

(() => {
  const art = document.querySelector(".cutscene-art");
  art.innerHTML = `
    <svg viewBox="0 0 640 300" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="scene-day" x2="0" y2="1"><stop stop-color="#526f70"/><stop offset="1" stop-color="#d0bb89"/></linearGradient>
        <linearGradient id="scene-storm" x2="0" y2="1"><stop stop-color="#273b40"/><stop offset="1" stop-color="#8d8c77"/></linearGradient>
        <linearGradient id="scene-ember-sky" x2="0" y2="1"><stop stop-color="#241e24"/><stop offset="1" stop-color="#a35537"/></linearGradient>
        <linearGradient id="scene-earth" x2="0" y2="1"><stop stop-color="#b09a77"/><stop offset="1" stop-color="#66513d"/></linearGradient>
        <linearGradient id="scene-rock" x2=".8" y2="1"><stop stop-color="#919b8c"/><stop offset=".5" stop-color="#5a6c68"/><stop offset="1" stop-color="#293b3a"/></linearGradient>
        <radialGradient id="scene-glow"><stop stop-color="#f5ab5d" stop-opacity=".85"/><stop offset="1" stop-color="#c54b26" stop-opacity="0"/></radialGradient>
        <linearGradient id="scene-vignette" x2="0" y2="1"><stop stop-color="#161b1b" stop-opacity=".35"/><stop offset=".3" stop-color="#151a19" stop-opacity="0"/><stop offset="1" stop-color="#171817" stop-opacity=".38"/></linearGradient>
        <linearGradient id="portrait-skin" x2=".8" y2="1"><stop stop-color="#f0c49d"/><stop offset=".55" stop-color="#cf9671"/><stop offset="1" stop-color="#88583f"/></linearGradient>
        <linearGradient id="portrait-steel" x2=".8" y2="1"><stop stop-color="#b6c4b8"/><stop offset=".42" stop-color="#71857c"/><stop offset="1" stop-color="#354943"/></linearGradient>
        <linearGradient id="portrait-gold" x2=".8" y2="1"><stop stop-color="#f3d599"/><stop offset=".45" stop-color="#c39355"/><stop offset="1" stop-color="#6f492d"/></linearGradient>
        <linearGradient id="portrait-beard" x2=".8" y2="1"><stop stop-color="#bb8253"/><stop offset=".55" stop-color="#805438"/><stop offset="1" stop-color="#493526"/></linearGradient>
        <linearGradient id="portrait-shade" x2="1" y2="0"><stop stop-color="#151d1a" stop-opacity=".88"/><stop offset=".58" stop-color="#19221e" stop-opacity=".45"/><stop offset="1" stop-color="#1b201d" stop-opacity=".12"/></linearGradient>
        <pattern id="scene-gravel" width="47" height="31" patternUnits="userSpaceOnUse">
          <path d="m3 7 6-2 2 2-4 2zm20 13 8-2 2 2-7 2zm17-15 3-1 2 1-3 2zM10 26l4-1 2 1-4 2z" fill="#243332" opacity=".24"/>
          <path d="m16 8 4-1m16 20 6-2M2 19l3-1" stroke="#ded0ab" stroke-width="1" opacity=".32"/>
        </pattern>
        <pattern id="scene-masonry" width="74" height="42" patternUnits="userSpaceOnUse">
          <path d="M0 1h74M0 41h74M36 0v19M0 20h74M10 20v22M58 20v22" fill="none" stroke="#181c1d" stroke-width="2" opacity=".42"/>
          <path d="M4 4h27m10 1h26M2 23h6m7 1h37m10 0h9" fill="none" stroke="#ad8570" stroke-width="1" opacity=".25"/>
        </pattern>
        <linearGradient id="turf" x2=".8" y2="1">
          <stop stop-color="#70965a"/><stop offset=".55" stop-color="#5a7d4d"/><stop offset="1" stop-color="#395c43"/>
        </linearGradient>
        <linearGradient id="road" x2="0" y2="1">
          <stop stop-color="#b39a76"/><stop offset=".55" stop-color="#a68761"/><stop offset="1" stop-color="#8d704f"/>
        </linearGradient>
        <linearGradient id="iron" x2=".8" y2="1">
          <stop stop-color="#8d9991"/><stop offset=".45" stop-color="#596563"/><stop offset="1" stop-color="#303b39"/>
        </linearGradient>
        <linearGradient id="bronze" x2=".8" y2="1">
          <stop stop-color="#e0b96e"/><stop offset=".5" stop-color="#a97942"/><stop offset="1" stop-color="#684633"/>
        </linearGradient>
        <pattern id="grass" width="47" height="39" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
          <path d="M5 31l-2-6m2 6 3-8m-3 8 6-4M30 13l-2-5m2 5 4-6m-4 6 5-2" fill="none" stroke="#304f39" stroke-width="1" opacity=".48"/>
          <path d="M16 20l2-4m-2 4 5-2M42 36l1-5m-1 5 4-3" fill="none" stroke="#a3b57a" stroke-width=".8" opacity=".55"/>
          <circle cx="23" cy="33" r=".7" fill="#c6bd83" opacity=".65"/>
        </pattern>
        <pattern id="road-grit" width="41" height="33" patternUnits="userSpaceOnUse">
          <path d="M3 9l4-1m20 16 6-1M16 5l2 1m19 4 2 1" stroke="#6b553e" stroke-width="1" opacity=".35"/>
          <path d="M13 25l2-1 2 1-1 1zM31 4l3-1 1 1-2 1z" fill="#dfc69a" opacity=".43"/>
        </pattern>
        <g id="tuft" fill="none" stroke-linecap="round">
          <path d="M0 0q-4-7-5-8M0 0q-2-8 0-13M0 0q3-8 7-10M0 0q6-5 9-5" stroke="#304f38" stroke-width="2"/>
          <path d="M0-2q2-6 4-7" stroke="#b3bd80" stroke-width=".8"/>
        </g>
        <g id="stone">
          <path d="M-8 2-6-3 0-6 7-4 10 1 5 4-5 4Z" fill="#4a594b" opacity=".65" transform="translate(2 2)"/>
          <path d="M-8 1-5-4 0-6 7-4 9 1 4 3-5 3Z" fill="#9b907b" stroke="#4d554c" stroke-width="1"/>
          <path d="m-4-3 4-2 5 2M0-4l-1 3 3 1" fill="none" stroke="#d4c8a9" stroke-width=".7" opacity=".7"/>
        </g>
        <g id="dwarf">
          <ellipse cx="0" cy="26" rx="27" ry="7" fill="#202c22" opacity=".5"/>
          <path d="M-21 7-24 23l10 3 10-2 5-14M5 10 7 24l12 2 7-5-5-17" fill="#47352a" stroke="#262a2b" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="m-23 20 13 1 2 4-15 1zm30 1 13-1 3 4-15 2z" fill="#684633" stroke="#262a2b" stroke-width="1.5"/>
          <g class="dwarf-arms">
            <path d="m-18-17-10 5-4 16 8 7 8-5M18-17l10 5 4 15-7 7-9-5" fill="#596563" stroke="#262a2b" stroke-width="2.5" stroke-linejoin="round"/>
            <path d="m-27-12 8-5 4 5-2 7-11-1zm45 0 4-5 8 5 1 6-11 1z" fill="url(#iron)" stroke="#262a2b" stroke-width="1.5"/>
          </g>
          <path d="m-19-18 7-6h24l7 6 4 20-7 15-16 5-16-5-7-15z" fill="#43594b" stroke="#262a2b" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="m-18-13 9-6h18l9 6-2 15-16 6-16-6z" fill="url(#iron)" stroke="#262a2b" stroke-width="1.5"/>
          <path d="M-14-10-3-15m7-1 9 3M-14-3l4 2m18-6 5 1" fill="none" stroke="#c1c6ae" stroke-width="1" opacity=".7"/>
          <path d="m-19 4 38-1 1 6-40 1z" fill="#684633" stroke="#262a2b" stroke-width="1.5"/>
          <path d="M-3 3h7v7h-7z" fill="url(#bronze)" stroke="#3b3429" stroke-width="1"/>
          <path d="M-13-24v12l5 8L0 0l8-4 5-8v-12z" fill="#c49b78" stroke="#262a2b" stroke-width="2"/>
          <path d="m-13-16 5 2 4-2 4 3 4-3 5 2 4-3 1 9-5 9-9 7-9-7-5-9z" fill="#765541" stroke="#262a2b" stroke-width="1.5"/>
          <path d="m-8-7 1 7 3 3m4-10v12m5-12-1 9-2 3" fill="none" stroke="#b28b66" stroke-width="1" stroke-linecap="round"/>
          <path d="m-10-19 4-1m11 0 4 1" stroke="#302a25" stroke-width="2" stroke-linecap="round"/>
          <path d="m-16-22 3-9 7-4H7l7 4 3 9-3 4-28 1z" fill="url(#iron)" stroke="#262a2b" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="m-13-23 27-1 1 4-29 1z" fill="url(#bronze)" stroke="#45382a" stroke-width="1"/>
          <path d="m-2-34 3-2 3 2-1 10-4 1z" fill="#a97942" stroke="#473a2a" stroke-width="1"/>
          <path d="m-10-29 5-3m10 1 4 2" stroke="#d2d3bb" stroke-width="1" opacity=".7"/>
          <circle cx="-11" cy="-21" r="1" fill="#eed291"/><circle cx="12" cy="-21" r="1" fill="#eed291"/>
          <path d="m-9-16 4 1m10 0 4-1" stroke="#ead5ad" stroke-width="1.5" stroke-linecap="round"/>
          <path d="m-15-9 4 2-2 2m25-5-3 3 2 2" fill="none" stroke="#d6d3bc" stroke-width=".8" opacity=".65"/>
          <path class="dwarf-arms" d="m-26 0-4 5 4 4 7-2 2-4M24 0l5 5-4 4-7-2-2-4" fill="#9b907b" stroke="#262a2b" stroke-width="1.5"/>
        </g>
        <g id="crossbow" stroke-linecap="round" stroke-linejoin="round">
          <path d="M-2-4H20l10 4-10 4H-2l-5-4z" fill="#684633" stroke="#262a2b" stroke-width="2"/>
          <path d="M7-3h14m-14 3h18" stroke="#bd915c" stroke-width="1"/>
          <path d="M13-15Q24-9 23 0q1 9-10 15" fill="none" stroke="#262a2b" stroke-width="5"/>
          <path d="M13-15Q24-9 23 0q1 9-10 15" fill="none" stroke="#a97942" stroke-width="2.5"/>
          <path d="m13-15 5 15-5 15" fill="none" stroke="#e0cf9f" stroke-width="1"/>
          <path d="M20-3v6" stroke="#e0b96e" stroke-width="2"/>
        </g>
        <g id="raider-art">
          <ellipse cx="0" cy="23" rx="22" ry="6" fill="#292c24" opacity=".42"/>
          <g id="back-leg"><path d="m-13 10-3 11 8 3 7-3 2-11" fill="#49382d" stroke="#262a2b" stroke-width="2"/><path d="m-17 20 9 1 2 3-12 1z" fill="#684633"/></g>
          <g id="front-leg"><path d="m3 10 2 11 10 2 5-4-5-10" fill="#614630" stroke="#262a2b" stroke-width="2"/><path d="m5 20 11-1 3 3-12 2z" fill="#8a6544"/></g>
          <path d="m-15-9-11 5-4 13 7 3 7-9M14-10l10 5 6 11-6 4-10-7" fill="#8b7438" stroke="#262a2b" stroke-width="2" stroke-linejoin="round"/>
          <path d="m-17-11 7-5h19l9 5 4 13-5 14-17 4-17-5-5-13z" fill="#6f5b39" stroke="#262a2b" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="m-14-8 11 2 13-5 5 4-3 13-11 4-14-4z" fill="#7a6d55" stroke="#262a2b" stroke-width="1.5"/>
          <path d="m-10-7 18 14m-16-9 15 11" stroke="#493a2e" stroke-width="2"/>
          <path d="M-19 7 18 5l2 5-39 2z" fill="#49382c" stroke="#262a2b" stroke-width="1.4"/>
          <path d="m-2 6 6-.4.5 5-6 .4z" fill="#a97942" stroke="#262a2b" stroke-width="1"/>
          <path d="m-12-25-16-7 7 13 9 2m23-8 16-7-7 13-9 2" fill="#8b7438" stroke="#262a2b" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="m-10-24-11-4 5 7m27-3 10-4-5 7" fill="none" stroke="#d9bd87" stroke-width="1" opacity=".65"/>
          <path d="m-13-29 7-5H7l7 5 1 11-5 8-10 4-10-4-5-8z" fill="#d3b65e" stroke="#262a2b" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="m-12-25 8 2m8 0 8-3" stroke="#302a23" stroke-width="2.4" stroke-linecap="round"/>
          <path d="m-9-21 4 1m9 0 4-1" stroke="#f1dfaa" stroke-width="1.6"/>
          <path d="m-2-20 1 5 3 1m-6 3 8-1" fill="none" stroke="#49372b" stroke-width="1.5" stroke-linecap="round"/>
          <path d="m-5-11 1 3 2-3m5-1 2 3 1-4" fill="#e1d3af" stroke="#49372b" stroke-width=".7"/>
          <path d="m7-28-3 4 3 1-3 4" fill="none" stroke="#e8c99a" stroke-width=".9" opacity=".8"/>
          <path d="m-13-29 2-5 7-3 4 2 5-2 7 4 1 5-6 1-4-3-4 3-5-2-6 2z" fill="#49382c" stroke="#262a2b" stroke-width="2"/>
          <path d="m-12-30 23-1" stroke="#a97942" stroke-width="1.5"/>
          <g display="none">
            <path d="m-15-27 2-8 8-4H7l7 5 1 7-4 2-23 1z" fill="url(#iron)" stroke="#262a2b" stroke-width="2" stroke-linejoin="round"/>
            <path d="m-14-28 28-1v3l-28 2z" fill="#a97942"/>
            <path d="m-9-34 4-2m6-1 5 1" stroke="#c3c6b5" stroke-width="1"/>
            <path d="m-20-10-6 2-2 8 8 2 4-7z" fill="url(#iron)" stroke="#262a2b" stroke-width="1.5"/>
          </g>
          <g display="none">
            <path d="m-11-36-5-8-1 11m26-3 5-8 2 11" fill="#c0ac83" stroke="#262a2b" stroke-width="2" stroke-linejoin="round"/>
            <path d="m-6-38 6-3 6 3-2 12H-4z" fill="#a97942" stroke="#262a2b" stroke-width="1.3"/>
            <path d="m12-6 10-4 6 5-1 13-8 8-8-5z" fill="#864b3d" stroke="#262a2b" stroke-width="2"/>
            <path d="m19-8 3 1-1 18-3 1z" fill="#b69a72"/>
          </g>
          <path d="m-24 4-7 15" stroke="#453329" stroke-width="3" stroke-linecap="round"/>
          <path d="m-33 11-3 3 2 6 6-1 3-4-5 1z" fill="#8d9690" stroke="#262a2b" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="m-23 3-4 3 2 4 4-1m44-6 5 2-1 4-5 1" fill="#d3b65e" stroke="#262a2b" stroke-width="1.4"/>
        </g>
        <pattern id="scene-rockwork" width="56" height="28" patternUnits="userSpaceOnUse">
          <path d="M0 0h56v28H0z" fill="#435653"/><path d="M0 1h56M0 27h56M28 0v13M0 14h56M9 14v14M44 14v14" fill="none" stroke="#263b39" stroke-width="2"/>
          <path d="M3 4h20m10 1h17M4 17h30m14 1h6" fill="none" stroke="#8a9990" opacity=".3"/>
        </pattern>
        <g id="scene-arch">
          <path d="M0 185V45L24 15h138l24 30v140h-38V83l-18-22H56L38 83v102z" fill="#283a39" stroke="#202d2c" stroke-width="5"/>
          <path d="M7 180V48L28 22h130l21 26v132h-24V78l-22-25H52L31 78v102z" fill="url(#scene-rockwork)" stroke="#819087" stroke-width="3"/>
          <path d="M27 180V76l23-26h86l23 26v104h-12V83l-17-19H56L39 83v97z" fill="#1c2b2b" stroke="#a49b7b" stroke-width="3"/>
          <path d="M55 56l10-17h57l9 17M68 43h49M12 63h18m125 0h18M10 109h20m126 0h19" fill="none" stroke="#b8b39a" stroke-width="2"/>
          <path d="M82 34l11-8 11 8-11 8zM15 137l8-6 7 6-7 6zm141 0 8-6 7 6-7 6z" fill="#caa66d" stroke="#453f32" stroke-width="2"/>
          <path d="M43 83h100v102H43z" fill="#1d2626"/><path d="M51 88h84v97H51z" fill="#44382c" stroke="#a57f4d" stroke-width="3"/>
          <path d="M93 89v95M57 92v88m16-89v91m40-91v91m16-90v89M51 116h84M51 155h84" fill="none" stroke="#b38e58" stroke-width="2" opacity=".7"/>
        </g>
        <g id="scene-tree">
          <path d="M-3 0v-48h7V0z" fill="#463c2d"/>
          <path d="M-24-20-10-39l-8 3 12-19-4 2L0-77l11 25-4-1 12 19-8-4 14 18z" fill="#294339" stroke="#223b31" stroke-width="2"/>
          <path d="m-15-23 13-7m-8-9 10-6m1-24 6 14m-8 19 14 6" fill="none" stroke="#668263" opacity=".65" stroke-width="1.5"/>
        </g>
        <g id="scene-forge-building">
          <path d="M0 137V46L22 23h140l22 23v91z" fill="#25252a" stroke="#c59a67" stroke-width="4"/>
          <path d="M9 129V49l18-18h130l18 18v80z" fill="#40322c" stroke="#75543e" stroke-width="3"/>
          <path d="M16 125V55h30v70zm122 0V55h30v70z" fill="#242629" stroke="#a37b58" stroke-width="3"/>
          <path d="M21 62h20m-20 17h20m-20 17h20m101-34h20m-20 17h20m-20 17h20" stroke="#886e57" stroke-width="2"/>
          <path d="M50 128V80l14-17h56l14 17v48z" fill="#1c1b1e" stroke="#c49b6a" stroke-width="4"/>
          <path d="M67 126V88l9-10h32l9 10v38z" fill="#d55b25" stroke="#6b3724" stroke-width="4"/>
          <path d="M73 105h38M74 113h36M79 97h27" stroke="#ffd277" stroke-width="3"/>
          <path d="M8 135h168v9H8zM57 49l36-19 35 19-35 14z" fill="#735039" stroke="#c69e6e" stroke-width="3"/>
          <path d="M71 48l22-12 21 12-21 11zM92 37v20" fill="none" stroke="#dfbd87" stroke-width="2"/>
          <g transform="translate(127 17) rotate(-30)"><path d="M-39-3h44v8h-44z" fill="#a87d4e" stroke="#2b2522" stroke-width="3"/><path d="M3-12h22l7 6v14l-7 6H3l-5-7V-7z" fill="url(#iron)" stroke="#2b2522" stroke-width="3"/><path d="M6-7h17v15H6zM9-4h11v9H9z" fill="none" stroke="#d4d0b8" stroke-width="1"/></g>
        </g>
      </defs>
      <g class="scene-background scene-opening">
        <path fill="url(#scene-day)" d="M0 0h640v300H0z"/><circle cx="505" cy="50" r="95" fill="#ead39b" opacity=".23"/>
        <path fill="#667d72" d="M0 168L72 81l48 46 63-75 87 111 53-51 63 55 95-106 112 102 47-28v100H0z"/>
        <path fill="#b0b9a1" opacity=".5" d="m47 111 25-30 20 20-20-8-10 14zm91-5 45-54 31 40-31-21-19 18zm310 0 33-45 38 35-37-15-16 17z"/>
        <path fill="#405e46" d="M0 158q111-44 229 4 131-39 235-9 96-35 176 9v138H0z"/>
        <path d="M0 50q67-26 132-7 29-8 58 3M242 29q44-14 92-4m72 51q63-20 121-4" fill="none" stroke="#eeddb6" stroke-width="5" stroke-linecap="round" opacity=".18"/>
        <path d="m0 167 72-29 63 17 42-11 60 17m60-5 47-20 43 14 61-16 51 18" fill="none" stroke="#90a989" stroke-width="3" opacity=".4"/>
        <path fill="#60804f" d="M0 203q120-43 237-14 145 22 230-14 113-20 173 18v107H0z"/><path fill="url(#grass)" d="M0 167h640v133H0z"/>
        <path fill="url(#scene-earth)" d="M0 300q139-83 299-64 122 9 250-47h91v111z"/><path fill="url(#road-grit)" d="M0 300q139-83 299-64 122 9 250-47h91v111z"/>
        <g transform="translate(445 87) scale(.67)"><use href="#scene-arch"/></g>
        <g opacity=".85"><use href="#scene-tree" transform="translate(22 202) scale(.8)"/><use href="#scene-tree" transform="translate(58 196) scale(.6)"/><use href="#scene-tree" transform="translate(370 196) scale(.72)"/><use href="#scene-tree" transform="translate(400 188) scale(.55)"/></g>
        <use href="#tuft" x="48" y="243"/><use href="#tuft" x="95" y="223"/><use href="#tuft" x="339" y="257"/><use href="#stone" x="387" y="229"/>
      </g>
      <g class="scene-background scene-stonehold">
        <path fill="url(#scene-storm)" d="M0 0h640v300H0z"/>
        <path fill="#526663" d="M0 160 85 43l55 58 76-94 79 98 72-76 83 92 75-75 115 119v135H0z"/>
        <path fill="#a0aa9d" opacity=".5" d="m37 110 48-67 31 33-30-10-19 22zm119-34 60-69 41 50-42-25-24 27zm170-7 41-40 34 39-35-20-18 17z"/>
        <path fill="#435754" d="M0 177 76 129l89 23 67-28 92 35 76-28 73 31 80-31 87 24v145H0z"/>
        <path fill="#62726b" d="m0 221 74-31 91 15 62-27 79 27 88-31 72 26 88-29 86 31v98H0z"/>
        <path d="M0 300q151-73 310-64 107 3 202-45h128v109z" fill="#8d8572"/>
        <path d="M0 180h640v120H0z" fill="url(#scene-gravel)"/>
        <path d="m9 171 70-35 67 18m28-31 48-36 45 47m44 15 56-23 47 17m-384 54 46-12 44 14m249-10 42-17 42 13" fill="none" stroke="#9eaa9b" stroke-width="3" opacity=".35"/>
        <path d="m44 158 18 5-6 10 18 6m86 7-14 8 5 11-11 6m198-61 13 9-7 11 17 8m28 11 11 10-7 10" fill="none" stroke="#344c49" stroke-width="2"/>
        <path d="M0 286q150-65 294-47m55-4q99-7 183-46M47 281l35-8m33-5 30-7m210-17 42-9m53-19 23-8" fill="none" stroke="#c3b79a" stroke-width="3" opacity=".5"/>
        <g transform="translate(430 69) scale(.83)"><use href="#scene-arch"/></g>
        <path d="m34 212 36-17 41 13-17 17-44 3zm281-23 28-17 32 13-7 21-45 3z" fill="url(#scene-rock)" stroke="#344b49" stroke-width="3"/>
        <path d="m38 207 30-10 25 8m225-17 25-13 20 9M91 154l-14 12 4 11-12 10m286-33 10 10-5 10 15 8" fill="none" stroke="#a4b0a1" stroke-width="2"/>
      </g>
      <g class="scene-background scene-forge">
        <path fill="url(#scene-ember-sky)" d="M0 0h640v300H0z"/><circle cx="497" cy="130" r="160" fill="url(#scene-glow)"/>
        <path fill="#30292c" d="M0 178 54 62l48 64 63-113 79 118 68-87 55 86 76-114 77 103 58-78 62 112v147H0z"/>
        <path fill="#53403c" d="m0 208 87-59 80 29 62-28 79 34 81-45 82 44 87-38 82 34v121H0z"/>
        <path d="M0 300q161-71 301-58 154 4 236-43h103v101z" fill="#755541"/>
        <path d="M0 148h640v152H0z" fill="url(#scene-masonry)" opacity=".55"/>
        <path d="m0 160 52-20 39 15 50-30 47 30m50 6 40-20 36 17m38 20 45-28 40 14" fill="none" stroke="#97705a" opacity=".38" stroke-width="3"/>
        <path d="M286 47q24-18 50-8 26-9 50 4m-50 24q32-20 65-10m82-35q21-13 42-3" fill="none" stroke="#93827a" stroke-width="8" opacity=".2" stroke-linecap="round"/>
        <path d="m0 274 85-24 75 13m239-25 46-17 47 4" fill="none" stroke="#d4a47b" stroke-width="3" opacity=".4"/>
        <g transform="translate(397 71) scale(1.05)"><use href="#scene-forge-building"/></g>
        <path d="m335 275 37-17 53 5 17 20-25 12-69-2z" fill="#f17426" stroke="#3b2521" stroke-width="6"/><path d="m353 276 28-8 28 3 10 9-22 5-30-2z" fill="#ffc15b"/>
      </g>
      <g class="scene-background scene-victory">
        <path fill="#292329" d="M0 0h640v300H0z"/><circle cx="425" cy="123" r="170" fill="url(#scene-glow)"/>
        <path fill="#4a3732" d="M0 95 76 66l72 21 71-45 78 35 72-50 72 37 89-39 110 42v233H0z"/>
        <path d="M0 80h640v150H0z" fill="url(#scene-masonry)"/>
        <path d="M0 81h640M0 95h640M72 82v113m194-113v114m318-114v114" fill="none" stroke="#231f20" stroke-width="8" opacity=".55"/>
        <path d="M0 203h640v97H0z" fill="#3c302c"/><path d="M0 240h640M0 267h640M95 203v37m141-37v37m153-37v37m137-37v37M42 240v27m127-27v27m152-27v27m139-27v27m132-27v27" stroke="#6d5343" stroke-width="2"/>
        <g transform="translate(333 25) scale(1.38)"><use href="#scene-forge-building"/></g>
        <path d="M436 203V147l11-14h44l12 14v56z" fill="#353536" stroke="#c19d6b" stroke-width="4"/><path d="M469 135v68m-24-36h49m-49 17h49" fill="none" stroke="#8e7556" stroke-width="3"/>
        <path d="M25 219h74l12-10h38l13 11h56v12H25z" fill="#332722" stroke="#967454" stroke-width="3"/><path d="M37 213h60m55 0h49" stroke="#e0b26e" stroke-width="2"/>
      </g>
      <g class="scene-background scene-defeat">
        <path fill="url(#scene-ember-sky)" d="M0 0h640v300H0z"/><circle cx="495" cy="117" r="160" fill="url(#scene-glow)"/>
        <path fill="#352d30" d="M0 179 78 68l51 51 85-94 79 121 63-80 68 75 90-103 126 145v117H0z"/>
        <path fill="#3b3431" d="M0 203q113-43 223-16 105 27 197-1 116-36 220 0v114H0z"/>
        <path d="M0 300q158-64 310-56 106-2 219-61h111v117z" fill="#675045"/>
        <path d="M0 170h640v130H0z" fill="url(#scene-gravel)"/>
        <path d="M303 61q22-23 52-14 29-15 56-4m47-10q27-16 50-5m-8 40q28-22 60-10" fill="none" stroke="#95837b" stroke-width="11" opacity=".22" stroke-linecap="round"/>
        <g transform="translate(423 77) scale(.87)"><use href="#scene-arch"/><path d="M120 59l-16 28 12 16-20 25 12 17-13 40" fill="none" stroke="#1b2221" stroke-width="7"/></g>
        <path d="m479 195 55 2-9 26-56-8z" fill="#302b27" stroke="#aa8050" stroke-width="4"/><path d="m484 200 39 15m-38-5 35 9" stroke="#bd9b6c" stroke-width="2"/>
        <path d="m410 249 18-21 23 7 9 21-16 8-29-2zm83 14 12-17 20 5 8 15-21 5z" fill="#6a6e62" stroke="#2d302c" stroke-width="3"/>
      </g>
      <g class="scene-background scene-retreat-clearing">
        <path fill="url(#scene-storm)" d="M0 0h640v300H0z"/>
        <circle cx="451" cy="69" r="44" fill="#d2c8a9" opacity=".22"/>
        <path d="M0 177 68 93l53 49 76-99 72 92 64-73 63 72 73-64 71 75 55-55 45 65v145H0z" fill="#354a48"/>
        <path d="m33 138 35-45 27 25-27-12-14 16m100-24 43-55 30 39-30-21-19 18m177 17 42-45 31 36-32-17-17 17" fill="none" stroke="#a2aaa0" stroke-width="4" opacity=".32"/>
        <path d="M0 183q91-26 179-4 108-43 199-6 133-30 262 7v120H0z" fill="#344c42"/>
        <g opacity=".8"><use href="#scene-tree" transform="translate(30 201) scale(1.05)"/><use href="#scene-tree" transform="translate(78 189) scale(.8)"/><use href="#scene-tree" transform="translate(525 189) scale(.85)"/><use href="#scene-tree" transform="translate(588 205) scale(1.1)"/></g>
        <path d="M0 300v-85q155-36 325-16 146-24 315 13v88z" fill="#6d6c58"/>
        <path d="M0 206h640v94H0z" fill="url(#scene-gravel)"/>
        <path d="M334 300q50-65 128-89 46-13 97-12-45 19-69 41-29 25-32 60z" fill="#8b8971"/>
        <path d="M355 290q43-54 102-71m-30 52 28-21m14-10 29-20" fill="none" stroke="#c7bea0" stroke-width="2" opacity=".4"/>
        <path d="m359 218 30-20 37 10 13 19-15 13-48-2zm116 18 18-21 33 4 13 19-18 10-36-2z" fill="url(#scene-rock)" stroke="#344b45" stroke-width="3"/>
        <path d="m365 216 24-14 25 7m-28 1-7 10m103 12 13-13 21 4m-20 2-4 10" fill="none" stroke="#b3baaa" stroke-width="2" opacity=".65"/>
        <path d="M92 219q44-8 76 1m111-16 33-4m-42 61 24-3m-165 23 35-4m394-48 24 3" fill="none" stroke="#b7ad8b" stroke-width="2" opacity=".55"/>
        <use href="#stone" x="48" y="243"/><use href="#stone" x="566" y="271"/><use href="#tuft" x="368" y="252"/><use href="#tuft" x="442" y="259"/><use href="#tuft" x="541" y="237"/><use href="#tuft" x="605" y="239"/>
      </g>
      <g class="scene-fire"><path d="M565 234q-11-18 2-36 1 11 8 12-1-18 11-28-3 19 9 27 7 12 0 25z" fill="#f27c32"/><path d="M577 232q-3-10 6-21 1 9 8 12l1 9z" fill="#ffd47a"/></g>
      <g class="scene-goblins">
        <g transform="translate(500 231) scale(.9)"><use href="#raider-art"/></g><g transform="translate(548 220) scale(.66)"><use href="#raider-art"/></g><g transform="translate(583 213) scale(.53)"><use href="#raider-art"/></g>
      </g>
      <g class="scene-party">
        <g transform="translate(144 247) scale(1.15)"><g class="scene-dwarf scene-dwarf-one">
          <use href="#dwarf"/><g transform="translate(2 5) rotate(-18)"><use href="#crossbow"/></g>
          <path d="m-14-26 8-9 17 1 6 10-11-4-10 3z" fill="#425d45" stroke="#273b31" stroke-width="2"/>
        </g></g>
        <g transform="translate(224 251) scale(1.35)"><g class="scene-dwarf scene-dwarf-two">
          <path d="m-20-10-13 27 20 9 28-1 18-9-13-27z" fill="#803e30" stroke="#28251f" stroke-width="2"/>
          <use href="#dwarf"/><path d="m-12-34 4-8 5 5 4-8 5 8 5-4 3 9z" fill="#d3ae70" stroke="#433629" stroke-width="2"/>
          <path d="M-10-13q5 3 10 0 5 3 10 0l-2 17-8 7-8-7z" fill="#b8864f" stroke="#4c382a" stroke-width="1"/>
          <path d="M-4-7v12m8-12V5" stroke="#e2bb79" stroke-width="1"/>
          <g class="captain-cheer">
            <path d="m-20-13-10-11-3-12-7 2 1 16 13 15zm40 0 10-11 3-12 7 2-1 16L26-3z" fill="#788980" stroke="#26332d" stroke-width="2.5"/>
            <path d="m-40-35 1-7 5-3 5 4-2 7zm80 0-1-7-5-3-5 4 2 7z" fill="#c69a77" stroke="#3b3028" stroke-width="2"/>
          </g>
        </g></g>
        <g transform="translate(301 247) scale(1.15)"><g class="scene-dwarf scene-dwarf-three">
          <use href="#dwarf"/><path d="M-16-2 16-2l-3 22-13 4-13-4z" fill="#754d38" stroke="#302a25" stroke-width="2"/>
          <path d="M-12 2h24M-9 9h18m-15 6h12" stroke="#c29164" stroke-width="1"/>
          <path class="scene-tools" d="m19 7 18-31m-7-5 15 8 4-6-14-8z" fill="#87928c" stroke="#343631" stroke-width="3"/>
        </g></g>
      </g>
      <g class="scene-celebration" fill="#dfb96e" stroke="#f7dfaa" stroke-width="1">
        <path d="m122 101 4 5-4 5-4-5zm47-18 3 4-3 4-3-4zm94 25 4 5-4 5-4-5zm50-25 3 4-3 4-3-4z"/>
        <path d="m143 122 3 3m55-29 3 4m40 29 4-3m50-12 4 2" fill="none" stroke-width="2"/>
      </g>
      <g class="scene-sparks" fill="#ffcd75"><circle cx="467" cy="96" r="2"/><circle cx="520" cy="73" r="1.5"/><circle cx="554" cy="113" r="2"/><circle cx="425" cy="62" r="1.5"/></g>
      <g class="scene-foreground scene-foreground-grass">
        <path d="M0 300v-33l17 12-4-22 16 21 3-13 12 35zm640 0v-29l-15 9 2-17-16 20-5-12-13 29z" fill="#263e30"/>
        <path d="m3 295 12-12m4 14 2-13m604 11-9-11" fill="none" stroke="#718a5c" stroke-width="2"/>
      </g>
      <g class="scene-foreground scene-foreground-stone">
        <path d="M0 300v-32l16-12 22 8 8 17 24 6 10 13zm640 0v-30l-14-10-19 9-9 18-21 4-9 9z" fill="#273c3a" stroke="#6b8179" stroke-width="2"/>
        <path d="m4 277 16-14 15 4m580 3 12-6 10 8" fill="none" stroke="#a1ac9c" stroke-width="1.5"/>
      </g>
      <g class="scene-foreground scene-foreground-forge">
        <path d="M0 300v-28l20-11 20 9 12 19 24 11zm640 0v-30l-22-9-19 13-10 15-24 11z" fill="#211e21" stroke="#68493d" stroke-width="2"/>
        <path d="m2 287 20-11 16 8m561 1 17-11 21 9" fill="none" stroke="#cc7444" stroke-width="2" opacity=".65"/>
      </g>
      <path d="M0 0h640v300H0z" fill="url(#scene-vignette)"/>
      <path d="M0 0h640v300H0z" fill="none" stroke="#191d1b" stroke-width="9" opacity=".45"/>
      <g transform="translate(700 0)">
        <g class="portrait-backdrops"></g>
        <path d="M0 0h640v300H0z" fill="url(#portrait-shade)"/>
        <g class="portrait-threat">
          <g transform="translate(500 241) scale(1.15)"><use href="#raider-art"/></g>
          <g transform="translate(548 223) scale(.8)"><use href="#raider-art"/></g>
          <g transform="translate(584 214) scale(.6)"><use href="#raider-art"/></g>
        </g>
        <g class="portrait portrait-scout" stroke-linejoin="round" stroke-linecap="round">
          <path d="M28 300q5-50 37-76l51-23 84 1 43 23q22 28 30 75z" fill="#354a3c" stroke="#182a23" stroke-width="7"/>
          <path d="m49 270 19-38 49-21 73-3 43 23 19 43-34 26H77z" fill="url(#portrait-steel)" stroke="#252f2b" stroke-width="5"/>
          <path d="m67 235 30-13 22 17-4 32-37 11-27-15zm118 2 24-19 31 16 15 33-27 15-35-10z" fill="#758b7d" stroke="#26332d" stroke-width="4"/>
          <path d="m79 238 22-7 12 9m89-1 14-9 24 12M78 246l19-7m113 0 20 9" fill="none" stroke="#d4d7bf" stroke-width="2" opacity=".75"/>
          <path d="M92 235q-21-19-23-56l8-70q14-52 82-57 67 5 82 57l8 68q-2 39-23 57l-26-31h-81z" fill="#2c4735" stroke="#192e23" stroke-width="7"/>
          <path d="M105 139q4-49 54-53 53 5 55 53l-7 43-16 20-33 11-32-14-17-20z" fill="url(#portrait-skin)" stroke="#39322b" stroke-width="5"/>
          <path d="M105 155q12 4 22-4l15 3 16-5 18 5 15-3 21 3-4 35-20 27-30 20-31-20-20-28z" fill="url(#portrait-beard)" stroke="#352a24" stroke-width="5"/>
          <path d="M116 157q11 7 22-2l20 7 19-7q13 8 25-2l-3 13-21 7-20-7-19 7-19-5z" fill="#9d6c49" stroke="#543d2d" stroke-width="2"/>
          <path d="m126 177 5 30 13 14m13-42v45m16-45-3 34-10 12m26-48-5 28" fill="none" stroke="#d6a678" stroke-width="2.5" opacity=".8"/>
          <path d="m117 136 19-5m43-1 20 4" stroke="#352820" stroke-width="6"/><path d="m120 141 14 2m46 0 14-2" stroke="#f1e4c4" stroke-width="4"/>
          <path d="m156 138-4 15 10 4m15-3 11-5" fill="none" stroke="#8a563d" stroke-width="3"/>
          <path d="M92 126 102 83l18-18 37-9 38 8 22 19 10 42-11 13-20-9-38-4-38 5-18 8z" fill="#3c6348" stroke="#1b3025" stroke-width="6"/>
          <path d="m105 119 23-25 34-7 32 8 22 24-21-8-35-5-32 6z" fill="#547d58" stroke="#78936d" stroke-width="2"/>
          <path d="m98 128 28-8 35-3 37 4 22 8" fill="none" stroke="#ad9a69" stroke-width="5"/>
          <g class="scout-warning-gesture">
            <path d="m213 239 13-7 19 16-8 15-17-6z" fill="url(#portrait-steel)" stroke="#26332d" stroke-width="4"/>
            <path d="m235 247 12-27 12 4-8 31-11 8-7-8z" fill="url(#portrait-steel)" stroke="#26332d" stroke-width="4"/>
            <path d="m246 221 3-13 6-9 4 2-1 11 8-6 4 3-6 11-9 6z" fill="url(#portrait-skin)" stroke="#3b3028" stroke-width="3"/>
            <path d="m253 216 7-5m-6 9 7-4" fill="none" stroke="#a76b4e" stroke-width="1.5"/>
          </g>
          <g class="scout-clear-gesture">
            <path d="m213 247 26 4 25-13 7 10-25 23-25 2z" fill="url(#portrait-steel)" stroke="#26332d" stroke-width="5"/>
            <path d="m258 239 12-10 7-2 2 4-5 5 11-1 2 5-8 9-10 2-9-3z" fill="url(#portrait-skin)" stroke="#3b3028" stroke-width="3"/>
            <path d="m270 240 9-1m-8 5 8-2" fill="none" stroke="#a76b4e" stroke-width="1.5"/>
          </g>
          <path d="m42 281 78-36 71 14 16 10-4 11-84-12-66 28z" fill="#6d492e" stroke="#272b25" stroke-width="5"/>
          <path d="M132 235q39 9 44 31-4 23-44 35" fill="none" stroke="#272b25" stroke-width="12"/><path d="M132 235q39 9 44 31-4 23-44 35" fill="none" stroke="#c49c64" stroke-width="5"/>
          <path d="m132 235 28 30-28 35" fill="none" stroke="#e8d8ae" stroke-width="2"/>
          <path d="m66 245 14-3 19 12-5 15-19-1-14-10z" fill="url(#portrait-steel)" stroke="#26332d" stroke-width="4"/>
          <path d="m90 255 12-7 12 3 3 9-9 10-13-1-8-7z" fill="#748478" stroke="#26332d" stroke-width="3"/>
          <path d="m94 257 12-4m-10 9 12-4" stroke="#cbd2bd" stroke-width="1.5"/>
        </g>
        <g class="portrait portrait-captain" stroke-linejoin="round" stroke-linecap="round">
          <path d="M17 300q8-56 49-82l47-18h96l50 18q39 27 48 82z" fill="#743b30" stroke="#2f2521" stroke-width="7"/>
          <path d="m44 300 18-61 47-27 50 16 50-16 47 27 18 61z" fill="url(#portrait-steel)" stroke="#29332e" stroke-width="6"/>
          <path d="m48 241 33-25 41 12 12 30-22 22-51-2-26-16zm147-13 40-12 34 25 11 22-27 15-49 2-23-22z" fill="#7e8d7e" stroke="#30372e" stroke-width="5"/>
          <path d="m48 248 32-22 31 10m94-1 29-9 33 23M60 259l28-15m136 0 28 14" fill="none" stroke="#d5d5ba" stroke-width="3"/>
          <path d="M100 129q3-52 59-57 56 5 59 57l-4 51-18 23-36 12-36-13-19-24z" fill="url(#portrait-skin)" stroke="#39322b" stroke-width="5"/>
          <path d="M101 155q15 4 26-4l14 3 18-5 18 5 16-3 22 3-3 43-20 31-33 31-34-31-20-32z" fill="url(#portrait-gold)" stroke="#4b3525" stroke-width="5"/>
          <path d="M113 159q14 6 25-3l21 7 20-7q12 9 24-1l-3 13-20 8-21-8-20 8-21-6z" fill="#d0a469" stroke="#735234" stroke-width="2"/>
          <path d="m123 179 8 40 14 20m14-56v61m19-61-4 40-12 21m32-65-9 38" fill="none" stroke="#f0d093" stroke-width="3" opacity=".75"/>
          <path d="m116 134 20-5m44 0 20 5" stroke="#3d2c22" stroke-width="6"/><path d="m119 140 15 2m47 0 15-2" stroke="#f6e8c9" stroke-width="4"/>
          <path d="m158 138-5 14 10 4" fill="none" stroke="#8a563d" stroke-width="3"/>
          <path d="M88 128 96 85l21-24 41-10 42 10 21 24 9 43-12 13-25-10-34-3-34 3-25 10z" fill="url(#portrait-steel)" stroke="#26322e" stroke-width="6"/>
          <path d="m105 86 5-29 15 14 10-29 24 22 24-22 11 29 15-14 5 29-18 14h-75z" fill="url(#portrait-gold)" stroke="#5c472d" stroke-width="4"/>
          <path d="m118 80 13 6 7-20 21 17 21-17 8 20 13-6M99 121l29-6 31-2 31 2 28 6" fill="none" stroke="#f5deb0" stroke-width="3"/>
          <path d="m148 99 11-11 11 11-11 11z" fill="#6d4b32" stroke="#f3d398" stroke-width="2"/>
          <g class="captain-rally-gesture">
            <path d="M63 259 39 235 31 207l14-5 12 22 24 16z" fill="url(#portrait-steel)" stroke="#29332e" stroke-width="5"/>
            <path d="m30 208-4-17 6-12 16 1 8 15-8 13-9 4z" fill="url(#portrait-skin)" stroke="#3b3028" stroke-width="3"/>
            <path d="m34 190 6-4m-5 9 8-4m-5 9 7-4" fill="none" stroke="#a76b4e" stroke-width="1.5"/>
          </g>
          <g class="captain-calm-gesture">
            <path d="m68 244-14 17 18 20 34-3 1-14-25-3 8-11z" fill="url(#portrait-steel)" stroke="#29332e" stroke-width="5"/>
            <path d="m104 263 13-5 12 3 2 5-7 2 7 3-2 5-16 4-10-4z" fill="url(#portrait-skin)" stroke="#3b3028" stroke-width="3"/>
            <path d="m115 265 9 1m-9 5 10 1" fill="none" stroke="#a76b4e" stroke-width="1.5"/>
          </g>
        </g>
        <g class="portrait portrait-smith" stroke-linejoin="round" stroke-linecap="round">
          <path d="M24 300q8-53 47-78l44-20h88l46 20q38 26 45 78z" fill="#444d46" stroke="#25302a" stroke-width="7"/>
          <path d="m47 300 18-60 43-27 51 18 48-18 44 27 18 60z" fill="url(#portrait-steel)" stroke="#26332d" stroke-width="6"/>
          <path d="m91 241 17-17 51 11 48-11 18 17-8 59H99z" fill="#704a34" stroke="#322a24" stroke-width="5"/>
          <path d="m111 246 47 7 49-7m-92 19 42 6 44-6m-82 19 39 5 39-5" fill="none" stroke="#c08c5f" stroke-width="3"/>
          <path d="M103 130q4-51 56-55 54 4 57 55l-5 50-17 24-35 12-35-13-17-24z" fill="url(#portrait-skin)" stroke="#39322b" stroke-width="5"/>
          <path d="M104 155q12 4 24-4l14 3 17-5 18 5 16-3 20 3-4 42-18 27-32 24-32-24-19-28z" fill="#5b4134" stroke="#302720" stroke-width="5"/>
          <path d="M115 158q12 7 23-2l21 6 19-6q13 8 24-1l-3 13-20 7-20-7-20 7-20-5z" fill="#805a42" stroke="#483329" stroke-width="2"/>
          <path d="m127 178 6 31 12 17m14-47v52m18-52-4 32-10 19m27-52-6 27" fill="none" stroke="#ad8260" stroke-width="2.5"/>
          <path d="m117 135 19-5m43 0 20 5" stroke="#352820" stroke-width="6"/><path d="m120 140 14 2m46 0 14-2" stroke="#f3e4c3" stroke-width="4"/>
          <path d="m157 139-4 14 10 4" fill="none" stroke="#8a563d" stroke-width="3"/>
          <path d="M91 125 99 87l20-22 39-9 40 9 20 22 8 38-11 12-25-8-32-3-32 3-24 8z" fill="url(#portrait-steel)" stroke="#26322e" stroke-width="6"/>
          <path d="m104 119 27-7 27-2 29 2 26 7M111 93l16-15m49 0 17 15" fill="none" stroke="#d2d7c6" stroke-width="3"/>
          <path d="M112 100q0-12 12-13h16l10 8 9-8h16q13 1 13 13l-6 12h-17l-7-8-8 8h-17z" fill="#584533" stroke="#28312d" stroke-width="4"/>
          <circle cx="130" cy="99" r="9" fill="#9dbabb" stroke="#d1ac73" stroke-width="3"/><circle cx="176" cy="99" r="9" fill="#9dbabb" stroke="#d1ac73" stroke-width="3"/>
          <path d="m126 96 5-4m41 4 5-4" stroke="#eaf3dc" stroke-width="2"/>
          <path d="m226 268 36-89 12 4-29 92z" fill="#835b3c" stroke="#302821" stroke-width="5"/>
          <path d="m245 170 8-25 37 9 5 28-10 12-34-7z" fill="url(#portrait-steel)" stroke="#28322f" stroke-width="5"/>
          <path d="m255 153 26 7 3 23-25-7zm5 5 17 5 2 13-17-5z" fill="none" stroke="#d8d6bd" stroke-width="2"/>
          <path d="m206 240 14-6 13 24-6 13-13-1-9-18z" fill="url(#portrait-steel)" stroke="#26332d" stroke-width="4"/>
          <path d="m224 265 7-16 12 5-6 17-10 3z" fill="url(#portrait-steel)" stroke="#26332d" stroke-width="4"/>
          <path d="m211 245 10-5m5 23 8-4" fill="none" stroke="#ccd3c2" stroke-width="1.5"/>
          <path d="m228 257-2-14 7-11 11 2 6 10-4 16-9 7z" fill="url(#portrait-skin)" stroke="#3b3028" stroke-width="3"/>
          <path d="m232 241 10 3m-12 3 11 3m-12 3 9 3" fill="none" stroke="#a76b4e" stroke-width="1.5"/>
        </g>
        <path d="M0 0h640v300H0z" fill="none" stroke="#191d1b" stroke-width="9" opacity=".45"/>
      </g>
    </svg>`;

  const stage = art.querySelector("svg");
  const captain = stage.querySelector(".scene-dwarf-two");
  const captainDwarf = stage.querySelector("#dwarf").cloneNode(true);
  captainDwarf.removeAttribute("id");
  captain.querySelector('use[href="#dwarf"]').replaceWith(captainDwarf);
  const backdrops = stage.querySelector(".portrait-backdrops");
  stage.querySelectorAll(".scene-background").forEach(background => {
    backdrops.append(background.cloneNode(true));
  });
  const portraits = new Set(["Scout", "Captain", "Smith"]);
  globalThis.updateCutsceneArtwork = speaker => {
    if (portraits.has(speaker)) {
      stage.setAttribute("viewBox", "700 0 640 300");
    } else {
      stage.setAttribute("viewBox", "0 0 640 300");
    }
  };
})();
