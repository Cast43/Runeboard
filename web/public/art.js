const palettes={asgard:['#f1d1ff','#9468bb','#39294e','#8157b5'],neutral:['#e8d4ff','#8e70b2','#342844','#a68bdf'],iron:['#f1c472','#91623a','#3c3031','#a94e37'],wild:['#aed49a','#547a54','#263d38','#638c52'],frost:['#b2e4ef','#527e9d','#253751','#5a83ba']};
export function art(kind='guard',f='iron',uid='a'){
 const [light,mid,dark,accent]=palettes[f]||palettes.iron;
 const id='a'+String(uid).replace(/[^a-zA-Z0-9]/g,'');
 const sword=`<path d="M127 106 L143 36 L149 24 L152 40 L136 110Z" fill="url(#${id}steel)" stroke="#332b2b" stroke-width="2"/><path d="M139 41 L132 91" stroke="#fff1c8" stroke-width="2"/><path d="M120 101 L146 110 L144 116 L119 109Z" fill="${light}" stroke="#493223" stroke-width="2"/>`;
 const guard=`<path d="M46 134 Q40 105 59 90 L79 79 L108 82 Q138 91 145 133Z" fill="${dark}" stroke="#211e26" stroke-width="3"/>
 <path d="M59 95 L76 82 L91 98 L104 82 L125 94 L113 135 L67 135Z" fill="url(#${id}steel)" stroke="${dark}" stroke-width="3"/>
 <path d="M75 87 L90 106 L106 87 M73 116 L90 127 L110 112" fill="none" stroke="${mid}" stroke-width="3"/>
 <path d="M69 57 Q70 32 91 29 Q113 34 117 58 L112 77 L94 91 L75 77Z" fill="url(#${id}steel)" stroke="${dark}" stroke-width="3"/>
 <path d="M69 57 L92 50 L117 57 L109 64 L94 61 L76 66Z" fill="${dark}"/>
 <path d="M78 60 L88 58 M99 58 L110 60" stroke="${light}" stroke-width="3"/>
 <path d="M91 51 L97 64 L92 79 L85 70Z" fill="${mid}" stroke="${dark}" stroke-width="2"/>
 <path d="M90 30 L94 16 L100 31 L96 45Z" fill="${accent}" stroke="${dark}" stroke-width="2"/>
 <path d="M46 97 Q58 85 74 91 L77 106 L56 115 L42 110Z M109 91 Q128 83 138 99 L145 112 L122 114Z" fill="url(#${id}steel)" stroke="${dark}" stroke-width="3"/>
 <path d="M39 106 L63 99 L82 112 L77 137 L58 151 L39 134Z" fill="${accent}" stroke="${light}" stroke-width="4"/>
 <path d="M59 108 L65 121 L59 139 L51 121Z" fill="${light}" stroke="${dark}" stroke-width="2"/>`;
 const knight=guard+sword+`<path d="M78 35 Q89 14 108 22 Q121 29 126 43 Q107 32 98 39Z" fill="${accent}" stroke="${dark}" stroke-width="2"/>`;
 const archer=`<path d="M45 140 Q47 101 74 85 L106 83 Q131 98 140 140Z" fill="${accent}" stroke="${dark}" stroke-width="3"/>
 <path d="M69 89 L92 113 L110 88 L126 135 L59 135Z" fill="url(#${id}steel)" stroke="${dark}" stroke-width="3"/>
 <path d="M61 77 Q56 36 90 23 Q117 30 123 66 L112 91 L101 79 L76 88Z" fill="${accent}" stroke="${dark}" stroke-width="3"/>
 <path d="M75 55 Q91 40 108 54 L107 71 L92 84 L79 72Z" fill="#d9a27a" stroke="${dark}" stroke-width="2"/>
 <path d="M66 56 Q79 33 98 36 L112 54 L96 48 L82 60Z" fill="${mid}"/>
 <path d="M81 60 L88 58 M98 58 L105 60" stroke="${dark}" stroke-width="3"/>
 <path d="M133 32 Q167 78 135 137" fill="none" stroke="${light}" stroke-width="5"/><path d="M133 32 L135 137 M106 85 L155 82" stroke="${dark}" stroke-width="2"/><path d="M155 82 L145 77 L147 88Z" fill="${light}"/>`;
 const golem=`<g stroke="${dark}" stroke-width="3" fill="url(#${id}rock)"><path d="M33 104 L44 78 L69 72 L88 88 L109 74 L135 79 L151 106 L140 140 L44 140Z"/><path d="M65 53 L77 33 L102 29 L119 49 L115 72 L98 87 L75 78Z"/><path d="M32 96 L48 80 L67 90 L61 113 L37 122Z M113 91 L134 80 L150 99 L142 124 L119 113Z"/><path d="M66 92 L89 84 L111 94 L113 120 L93 135 L70 121Z"/></g>
 <path d="M76 53 L89 58 L80 62Z M100 57 L112 52 L108 63Z M91 94 L100 107 L91 120 L82 107Z" fill="${light}" stroke="${accent}" stroke-width="2"/>`;
 const spell=`<g stroke="${light}" stroke-width="3" fill="none"><circle cx="90" cy="76" r="41"/><circle cx="90" cy="76" r="30"/><path d="M90 26 L135 105 L45 105Z M90 126 L45 47 L135 47Z"/></g><path d="M97 38 L68 81 H86 L80 115 L115 65 H95Z" fill="${light}" stroke="${dark}" stroke-width="3"/>`;
 return `<svg viewBox="0 0 180 154" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
 <linearGradient id="${id}bg" x2=".8" y2="1"><stop stop-color="${light}"/><stop offset=".52" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
 <linearGradient id="${id}steel" x2=".85" y2="1"><stop stop-color="#f5e4b8"/><stop offset=".27" stop-color="${light}"/><stop offset=".48" stop-color="${mid}"/><stop offset=".7" stop-color="${dark}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
 <linearGradient id="${id}rock" x2="1" y2="1"><stop stop-color="${light}"/><stop offset=".42" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
 <rect width="180" height="154" fill="url(#${id}bg)"/><circle cx="91" cy="53" r="39" fill="${light}" opacity=".34"/>
 <g fill="${dark}" opacity=".47"><path d="M0 105 L0 69 L13 56 L21 70 L31 44 L46 67 L57 62 L72 84 L89 67 L109 80 L132 52 L144 65 L158 40 L180 67 L180 115Z"/><path d="M8 83 V43 L14 32 L20 43 V85 M145 82 V39 L151 28 L157 39 V84"/></g>
 <g fill="none" stroke="${light}" opacity=".34"><circle cx="91" cy="53" r="45"/><path d="M0 20 L48 8 M132 16 L180 4 M0 40 L33 32 M151 33 L180 26"/></g>
  ${kind==='spell'?spell:kind==='golem'?golem:kind==='archer'?archer:kind==='knight'?knight:guard}
 <path d="M0 148 Q40 137 75 150 T180 143 V154 H0Z" fill="${dark}" opacity=".7"/></svg>`;
}
