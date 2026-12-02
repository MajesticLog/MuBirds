// Données des 7 oiseaux SVG de Zoé, recopiées à l'identique depuis
// oiseaux/SVG/oiseaux_idle_beat.html. Seuls changent les noms des constantes
// (SVG_BIRD_STROKE, SVG_BIRDS) pour éviter les collisions dans la page.
// dir : 1 = regarde à gauche, -1 = regarde à droite (sens des rotations)
const SVG_BIRD_STROKE = 'stroke="#252220" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"';
const SVG_BIRDS = [
  { name: 'Vermillon', vars: { '--dir': 1, '--wing-origin': '15% 30%', '--wing-amp': '-10deg', '--beak-top-origin': '90% 90%', '--beak-bot-origin': '90% 15%', '--beak-top-amp': '8deg', '--beak-bot-amp': '-8deg', '--sound-origin': '20% 90%' },
    svg: `<g class="bird__legs" ${SVG_BIRD_STROKE}><path d="M92 158 L88 188 L81 189" /><path d="M116 154 L123 182 L130 180 M123 182 L117 185" /></g>
    <g class="bird__body-group">
      <path d="M88 46 C112 48 124 64 130 98 L138 148 L104 158 C74 164 56 152 60 130 C64 106 76 78 88 46 Z" fill="#E65D28" />
      <path d="M67 110 C82 118 96 134 104 158 C74 164 56 152 60 130 C62 122 64 116 67 110 Z" fill="#F2E4CE" />
      <polygon class="bird__beak-top" points="88,46 93,65 76,60" fill="#252220" />
      <polygon class="bird__beak-bot" points="93,65 86,78 68,58" fill="#252220" />
      <circle class="bird__eye" cx="108" cy="77" r="5.5" fill="#252220" />
      <path class="bird__wing" d="M118 98 L178 114 C172 134 152 146 132 142 C114 138 110 118 118 98 Z" fill="#4E5B31" />
    </g>
    <g class="bird__sound" fill="#F2B830"><polygon points="114,38 122,20 128,23 117,40" /><polygon points="126,42 138,26 144,31 128,45" /></g>` },

  { name: 'Lavande', vars: { '--dir': -1, '--body-origin': '50% 92%', '--wing-origin': '75% 15%', '--wing-amp': '-6deg', '--tail-origin': '75% 15%', '--beak-origin': '10% 90%', '--beak-amp': '-10deg' },
    svg: `<g class="bird__legs" ${SVG_BIRD_STROKE}><path d="M104 166 L105 194 L112 194" /><path d="M122 162 L134 188 L141 186" /></g>
    <g class="bird__body-group">
      <polygon class="bird__tail" points="94,160 72,188 94,196 112,166" fill="#9A8CC2" />
      <path d="M98 48 L124 50 C134 72 144 114 148 152 L116 168 L86 166 Z" fill="#9A8CC2" />
      <path d="M142 84 C124 102 114 134 114 168 L148 152 C146 126 144 104 142 84 Z" fill="#F2E4CE" />
      <polygon class="bird__beak" points="124,50 140,32 133,57" fill="#252220" />
      <circle class="bird__eye" cx="113" cy="61" r="5.5" fill="#252220" />
      <path class="bird__wing" d="M104 98 C108 122 104 146 92 156 L56 156 Z" fill="#2D3D7B" />
    </g>` },

  { name: 'Ocre', vars: { '--dir': 1, '--body-origin': '55% 92%', '--tail-origin': '20% 90%', '--beak-origin': '80% 30%', '--beak-amp': '10deg' },
    svg: `<g class="bird__legs" ${SVG_BIRD_STROKE}><path d="M116 156 L108 184 L101 185" /><path d="M136 152 L140 180 L132 182" /></g>
    <g class="bird__body-group">
      <polygon class="bird__tail" points="124,84 128,58 147,58 134,92" fill="#252220" />
      <path d="M56 122 C54 88 86 72 122 82 C148 90 162 114 170 134 C148 154 114 164 86 154 C68 148 58 136 56 122 Z" fill="#EBA624" />
      <path d="M56 122 C74 114 96 120 106 136 C110 144 108 152 102 158 C78 160 58 144 56 122 Z" fill="#F2E4CE" />
      <g fill="#3B352D">
        <path d="M122 88 C127 87 130 92 128 97 C124 98 121 94 122 88 Z" /><path d="M106 102 C112 101 115 107 112 112 C107 113 104 108 106 102 Z" />
        <path d="M132 106 C138 105 141 111 138 116 C133 117 130 112 132 106 Z" /><path d="M118 122 C124 121 127 127 124 132 C119 133 116 128 118 122 Z" />
        <path d="M142 124 C147 123 150 128 147 133 C143 134 140 129 142 124 Z" /><path d="M127 140 C132 139 134 144 132 148 C128 149 125 145 127 140 Z" />
      </g>
      <polygon class="bird__beak" points="66,146 60,162 77,152" fill="#252220" />
      <circle class="bird__eye" cx="80" cy="138" r="5.5" fill="#252220" />
    </g>` },

  { name: 'Rouge-gorge', vars: { '--dir': -1, '--body-origin': '45% 90%', '--tail-origin': '90% 90%', '--sound-origin': '10% 85%', '--beak-top-amp': '-7deg', '--beak-bot-amp': '7deg' },
    svg: `<g class="bird__legs" ${SVG_BIRD_STROKE}><path d="M104 156 L106 188 L98 190" /></g>
    <g class="bird__body-group">
      <g class="bird__leg-kick" ${SVG_BIRD_STROKE}><path d="M128 150 L148 160 L158 144" /></g>
      <polygon class="bird__tail" points="64,96 42,66 53,60 72,88" fill="#252220" />
      <path d="M84 52 C110 50 128 74 134 114 C138 140 122 158 98 158 C72 158 58 136 62 104 C66 74 74 54 84 52 Z" fill="#F2E4CE" />
      <path d="M108 56 C92 58 80 76 76 112 L62 126 C58 94 66 54 88 52 C96 51 103 53 108 56 Z" fill="#252220" />
      <path d="M88 86 C110 86 130 100 136 122 L134 132 L128 134 L126 146 C104 146 84 132 82 106 C81 96 84 88 88 86 Z" fill="#F26B6C" />
      <polygon class="bird__beak-top" points="124,68 140,56 132,73" fill="#252220" />
      <polygon class="bird__beak-bot" points="132,73 146,77 128,82" fill="#252220" />
      <circle class="bird__eye" cx="110" cy="76" r="5" fill="#252220" />
    </g>
    <g class="bird__sound" fill="#F26B6C"><polygon points="150,60 158,46 164,49 153,62" /><polygon points="156,66 168,58 170,63 157,68" /></g>` },

  { name: 'Rayé', vars: { '--dir': -1, '--wing-origin': '85% 25%', '--wing-amp': '-7deg', '--tail-origin': '90% 90%', '--beak-top-amp': '-7deg', '--beak-bot-amp': '7deg' },
    svg: `<g class="bird__legs" ${SVG_BIRD_STROKE}><path d="M92 158 L86 186 L98 190" /><path d="M114 158 L118 182 L130 182" /></g>
    <g class="bird__body-group">
      <polygon class="bird__tail" points="64,132 42,106 58,98 74,126" fill="#5A6938" />
      <polygon points="74,146 88,160 92,148" fill="#2D2B27" />
      <path d="M88 106 C92 78 110 62 132 66 C152 70 162 94 158 122 C154 148 128 162 96 158 Z" fill="#F2E4CE" />
      <path d="M90 106 C94 78 112 62 134 66 C148 68 156 78 158 90 L90 108 Z" fill="#5479A8" />
      <defs><clipPath id="wing5-clip"><path d="M114 102 C122 126 112 148 88 152 C64 156 44 142 36 124 L114 102 Z" /></clipPath></defs>
      <g class="bird__wing" clip-path="url(#wing5-clip)">
        <rect x="30" y="96" width="96" height="64" fill="#6D7E44" /><rect x="52" y="96" width="14" height="64" fill="#4E5B31" />
        <rect x="78" y="96" width="14" height="64" fill="#4E5B31" /><rect x="102" y="96" width="14" height="64" fill="#4E5B31" />
      </g>
      <polygon class="bird__beak-top" points="148,74 164,68 153,79" fill="#252220" />
      <polygon class="bird__beak-bot" points="153,79 168,78 152,85" fill="#252220" />
      <circle class="bird__eye" cx="134" cy="84" r="5.5" fill="#252220" />
    </g>` },

  { name: 'Huppe rose', vars: { '--dir': -1, '--body-origin': '50% 92%', '--wing-origin': '85% 25%', '--wing-amp': '-6deg', '--beak-origin': '10% 50%', '--beak-amp': '-8deg' },
    svg: `<g class="bird__legs" ${SVG_BIRD_STROKE}><path d="M104 166 L103 190 L98 190" /><path d="M122 166 L120 190 L125 190" /></g>
    <g class="bird__body-group">
      <g class="bird__crest" fill="#F27E74">
        <path d="M114 78 C100 66 90 64 92 72 C94 78 106 80 114 78 Z" /><path d="M118 76 C104 58 88 50 86 56 C84 62 104 72 118 76 Z" />
        <path d="M122 76 C116 56 112 46 118 46 C124 46 126 62 122 76 Z" />
      </g>
      <path d="M94 94 C112 72 142 74 156 96 C168 118 164 152 142 166 C120 172 96 170 84 158 C72 142 78 114 94 94 Z" fill="#F68E94" />
      <path d="M94 94 C106 76 132 72 148 84 C156 90 158 98 158 106 C140 104 124 106 114 110 Z" fill="#F2E4CE" />
      <polygon class="bird__beak" points="148,86 168,82 154,96" fill="#252220" />
      <circle class="bird__eye" cx="137" cy="94" r="5.5" fill="#252220" />
      <path class="bird__wing" d="M104 106 C112 126 104 152 84 160 C72 164 60 164 54 162 L62 144 L36 134 C62 122 86 112 104 106 Z" fill="#252220" />
    </g>` },

  { name: 'Olive', vars: { '--dir': -1, '--body-origin': '45% 88%', '--wing-origin': '85% 20%', '--wing-amp': '-8deg', '--tail-origin': '90% 50%', '--sound-origin': '10% 85%', '--beak-top-amp': '-7deg', '--beak-bot-amp': '7deg' },
    svg: `<g class="bird__legs" ${SVG_BIRD_STROKE}><path d="M104 156 L98 182 L106 188" /></g>
    <g class="bird__body-group">
      <g class="bird__leg-stride" ${SVG_BIRD_STROKE}><path d="M128 150 L154 162 L166 144" /></g>
      <polygon class="bird__tail" points="78,128 58,104 40,132 72,146" fill="#252220" />
      <path d="M120 66 C138 64 152 82 154 108 C156 138 134 162 102 160 C84 158 72 144 74 128 C90 106 106 84 120 66 Z" fill="#9FA95A" />
      <path d="M154 108 C134 120 116 138 102 160 C134 162 156 138 154 108 Z" fill="#F2E4CE" />
      <path class="bird__wing" d="M122 100 C124 122 110 144 88 154 C74 160 62 158 56 156 C80 134 102 116 122 100 Z" fill="#322E2A" />
      <polygon class="bird__beak-top" points="142,68 154,52 150,71" fill="#252220" />
      <polygon class="bird__beak-bot" points="150,71 162,72 148,79" fill="#252220" />
      <circle class="bird__eye" cx="132" cy="77" r="5" fill="#252220" />
    </g>
    <g class="bird__sound" fill="#879448"><polygon points="164,58 172,46 178,50 166,60" /><polygon points="168,64 184,56 186,62 169,67" /></g>` }
];
