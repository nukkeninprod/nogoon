// Small mock windows for list pages, drawn in the home page's style
// (dark window, traffic lights, soft glow, slow float). Each one shows the
// same thing for a different kind of blocker: what its off switch looks like.
// They are schematic illustrations, not copies of any product's interface.

const dots = `<div class="flex gap-2">
                <div class="w-3 h-3 rounded-full bg-rose-500/80 border border-rose-600"></div>
                <div class="w-3 h-3 rounded-full bg-amber-500/80 border border-amber-600"></div>
                <div class="w-3 h-3 rounded-full bg-emerald-500/80 border border-emerald-600"></div>
              </div>`;

function frame(title, body, { glow = 'from-rose-400 to-orange-500', bar } = {}) {
  const top = bar || `<div class="text-xs font-semibold tracking-wide text-slate-400">${title}</div>
              <div class="w-12"></div>`;
  return `<div class="relative w-full max-w-md mx-auto perspective-1000 z-10 pt-10 lg:pt-0" aria-hidden="true">
          <div class="absolute inset-0 bg-gradient-to-tr ${glow} rounded-[2rem] blur-2xl opacity-20 transform rotate-3"></div>
          <div class="relative bg-slate-900 rounded-2xl shadow-2xl border border-slate-700/50 overflow-hidden flex flex-col h-72 preserve-3d animate-float-3d ring-1 ring-white/10">
            <div class="bg-slate-800/80 backdrop-blur px-4 py-3 flex items-center justify-between gap-3 border-b border-slate-700/80">
              ${dots}
              ${top}
            </div>
            <div class="flex-1 relative flex flex-col items-center justify-center p-6 text-center">
              ${body}
            </div>
          </div>
        </div>`;
}

const icon = (path, color) => `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const lock = '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>';
const badge = (svg, tone) => `<div class="w-14 h-14 rounded-full flex items-center justify-center mb-4 border ${tone}">${svg}</div>`;

export const visuals = {
  // A settings lock whose password the user picked.
  password: () => frame('Settings', `
              ${badge(icon(lock, '#fb7185'), 'bg-rose-500/10 border-rose-500/20')}
              <div class="text-white font-bold text-lg mb-3">Settings are locked</div>
              <div class="w-full max-w-[15rem] bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-left font-mono text-slate-300 text-sm tracking-[0.3em]">••••••••</div>
              <div class="mt-3 text-xs font-semibold text-rose-300">Password chosen by: you</div>`),

  // Two DNS fields in network settings.
  dns: () => frame('Network settings', `
              <div class="w-full text-left">
                <div class="text-[11px] uppercase tracking-widest text-slate-500 font-semibold mb-2">DNS servers</div>
                <div class="flex items-center justify-between bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 mb-2 font-mono text-sm text-slate-200"><span>185.228.168.10</span><span class="text-rose-400 font-bold">−</span></div>
                <div class="flex items-center justify-between bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 font-mono text-sm text-slate-200"><span>185.228.169.11</span><span class="text-rose-400 font-bold">−</span></div>
                <div class="mt-4 flex items-center justify-between">
                  <span class="text-xs font-semibold text-rose-300">Two fields to clear</span>
                  <span class="px-3 py-1.5 rounded-md bg-slate-700 text-slate-100 text-xs font-semibold">Use automatic</span>
                </div>
              </div>`),

  // A report that goes to someone else, after the fact.
  report: () => frame('Weekly report', `
              <div class="w-full text-left">
                <div class="flex items-center justify-between mb-3">
                  <span class="text-[11px] uppercase tracking-widest text-slate-500 font-semibold">To: your ally</span>
                  <span class="text-[11px] font-semibold text-slate-500">Sent Monday</span>
                </div>
                <div class="flex items-center gap-3 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 mb-2"><span class="w-2 h-2 rounded-full bg-emerald-400"></span><span class="h-2 rounded bg-slate-600 flex-1"></span></div>
                <div class="flex items-center gap-3 bg-slate-800 border border-rose-500/40 rounded-lg px-3 py-2 mb-2"><span class="w-2 h-2 rounded-full bg-rose-400"></span><span class="text-xs font-semibold text-rose-300">Flagged · Tuesday 23:14</span></div>
                <div class="flex items-center gap-3 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2"><span class="w-2 h-2 rounded-full bg-emerald-400"></span><span class="h-2 rounded bg-slate-600 flex-1"></span></div>
                <div class="mt-4 text-xs font-semibold text-rose-300">It arrives after you looked</div>
              </div>`),

  // An uninstall request waiting for someone to approve it.
  approval: () => frame('Removal request', `
              ${badge(icon('<circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline>', '#fbbf24'), 'bg-amber-500/10 border-amber-500/20')}
              <div class="text-white font-bold text-lg mb-1">Uninstall requested</div>
              <div class="text-slate-400 text-sm font-medium mb-4">Waiting for approval</div>
              <div class="flex gap-3">
                <span class="px-4 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm font-semibold">Approve</span>
                <span class="px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-sm font-semibold">Deny</span>
              </div>`, { glow: 'from-amber-400 to-orange-500' }),

  // A locked block that ends when its timer does.
  timer: () => frame('Block locked', `
              ${badge(icon(lock, '#fbbf24'), 'bg-amber-500/10 border-amber-500/20')}
              <div class="font-mono text-white text-4xl font-bold tracking-wider mb-2">02:14:36</div>
              <div class="text-slate-400 text-sm font-medium mb-4">until this block unlocks</div>
              <div class="flex gap-2">
                <span class="px-3 py-1.5 rounded-md bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold">List: written by you</span>
                <span class="px-3 py-1.5 rounded-md bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold">Timer: set by you</span>
              </div>`, { glow: 'from-amber-400 to-orange-500' }),

  // nogoon: the page just doesn't load, and there is nothing to click.
  blocked: () => frame('', `
              ${badge(`<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><line x1="9" y1="9" x2="15" y2="15"></line><line x1="15" y1="9" x2="9" y2="15"></line></svg>`, 'bg-blue-500/10 border-blue-500/20')}
              <div class="text-white font-bold text-xl mb-2 tracking-tight">Access Restricted</div>
              <div class="text-slate-400 text-sm font-medium mb-4">This site is blocked on this computer.</div>
              <div class="flex flex-wrap justify-center gap-2">
                <span class="px-3 py-1.5 rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs font-semibold">No off switch</span>
                <span class="px-3 py-1.5 rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs font-semibold">No password</span>
                <span class="px-3 py-1.5 rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs font-semibold">No timer</span>
              </div>`, {
    glow: 'from-blue-400 to-indigo-500',
    bar: `<div class="flex-1 bg-slate-900/80 rounded-lg py-1.5 px-3 flex items-center border border-slate-700/50 shadow-inner">
                <span class="text-sm font-mono text-slate-200 flex items-center tracking-wide"><span class="typing-effect"></span><span class="cursor"></span></span>
              </div>`,
  }),
};
