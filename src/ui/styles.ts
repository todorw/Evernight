/**
 * The whole interface stylesheet, injected once. Everything is sized in rem,
 * and rem itself follows the viewport (≈14px at 720p, ≈42px at 4K), so the
 * layout is identical at every resolution. Textures come from textures.ts.
 */
import { makeUiTextures } from './textures';

const CSS = /* css */ `
html{font-size:clamp(10px,min(1.95vh,1.1vw),46px)}

.en-ui{
  --serif:'Palatino Linotype','Book Antiqua',Palatino,'URW Palladio L',Georgia,serif;
  --ink:#0a0608; --bone:#e9dfc4; --gold:#c9a45c; --gold-hi:#f3dc98; --gold-lo:#6a4e22;
  --parch-ink:#2c1a0c; --blood:#b3182a; --mana:#2c5ad8; --stam:#4aa63a;
  --common:#e0d6ba; --fine:#62d46a; --rare:#5c9eff; --relic:#cf92ff;
  --outline:0 0 .12em #000,.07em .07em 0 #000,-.07em .07em 0 #000,.07em -.07em 0 #000,-.07em -.07em 0 #000,0 .14em .1em rgba(0,0,0,.9);
  position:absolute;inset:0;overflow:hidden;font-family:var(--serif);font-size:1rem;line-height:1.3;color:var(--bone);
  user-select:none;-webkit-user-select:none;cursor:default;
}
.en-ui *,.en-ui *::before,.en-ui *::after{box-sizing:border-box}
:where(.en-ui) button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
:where(.en-ui) :is(h1,h2,h3,h4,h5,p){margin:0;font-weight:normal}
.en-hidden{display:none!important}
.en-layer{position:absolute;inset:0;pointer-events:none}
.en-out{text-shadow:var(--outline)}
.en-caps{font-variant:small-caps;letter-spacing:.14em}
.en-ico{width:100%;height:100%;display:block;filter:drop-shadow(0 .08rem .05rem rgba(0,0,0,.8))}

/* ───────── panels, buttons, slots ───────── */
.en-panel{
  position:relative;border:.86rem solid transparent;border-image:var(--tex-frame) 12 / .86rem / 0 round;
  background:linear-gradient(180deg,rgba(60,48,84,.16),rgba(0,0,0,.34)),var(--tex-stone);background-size:auto,9rem 9rem;
  image-rendering:pixelated;box-shadow:0 .5rem 2.2rem rgba(0,0,0,.85);
}
.en-panel>.en-corner{position:absolute;width:2.6rem;height:2.6rem;color:var(--gold);opacity:.55;pointer-events:none}
.en-panel>.en-corner svg{width:100%;height:100%;display:block}
.en-corner.tl{left:.1rem;top:.1rem}
.en-corner.tr{right:.1rem;top:.1rem;transform:scaleX(-1)}
.en-corner.bl{left:.1rem;bottom:.1rem;transform:scaleY(-1)}
.en-corner.br{right:.1rem;bottom:.1rem;transform:scale(-1,-1)}
.en-inset{
  background:linear-gradient(180deg,rgba(0,0,0,.25),rgba(0,0,0,.05)),var(--tex-stone-dark);background-size:auto,8rem 8rem;image-rendering:pixelated;
  box-shadow:inset 0 0 0 1px #000,inset .1rem .1rem 0 1px rgba(0,0,0,.7),inset -.07rem -.07rem 0 1px rgba(160,130,80,.28),inset 0 0 1.2rem rgba(0,0,0,.7);
}
.en-parch{
  background:var(--tex-parch);background-size:10rem 10rem;image-rendering:pixelated;color:var(--parch-ink);
  box-shadow:inset 0 0 0 1px #1a0e06,inset 0 0 0 .14rem rgba(120,84,40,.6),inset 0 0 2.2rem rgba(70,36,10,.75),0 0 0 1px #000;
}
.en-h{font-variant:small-caps;letter-spacing:.16em;color:var(--gold-hi);text-shadow:0 .08em 0 #000,0 0 .5em rgba(0,0,0,.9);font-size:1.15rem}
.en-parch .en-h{color:#5a1a10;text-shadow:0 1px 0 rgba(255,240,200,.5)}
.en-sub{font-size:.82rem;color:#a89a80;letter-spacing:.06em}
.en-btn{
  position:relative;display:inline-flex;align-items:center;justify-content:center;gap:.4em;min-height:2.1rem;padding:.25rem 1.1rem;
  font-variant:small-caps;letter-spacing:.12em;font-size:1.02rem;color:var(--gold-hi)!important;text-shadow:0 .08em 0 #000;
  background:linear-gradient(180deg,rgba(255,236,190,.16),rgba(0,0,0,.3)),var(--tex-stone)!important;background-size:auto,7rem 7rem!important;image-rendering:pixelated;
  box-shadow:0 0 0 1px #000,inset 0 0 0 1px rgba(0,0,0,.8),inset .09rem .09rem 0 1px rgba(240,210,140,.42),inset -.09rem -.09rem 0 1px rgba(0,0,0,.72),0 .16rem .3rem rgba(0,0,0,.7);
  pointer-events:auto;
}
.en-btn:hover,.en-btn.sel{color:#fff!important;filter:brightness(1.3);box-shadow:0 0 0 1px #000,inset 0 0 0 1px rgba(0,0,0,.8),inset .09rem .09rem 0 1px rgba(255,230,160,.7),inset -.09rem -.09rem 0 1px rgba(0,0,0,.72),0 0 .7rem rgba(240,190,90,.45)}
.en-btn:active{transform:translateY(.06rem);filter:brightness(.95)}
.en-btn[disabled],.en-btn.dis{opacity:.4;filter:grayscale(.7);pointer-events:none}
.en-btn.small{min-height:1.6rem;padding:.1rem .7rem;font-size:.9rem}
.en-btn.danger{color:#ffb0a0!important}
.en-slot{
  position:relative;width:4.1rem;height:4.1rem;flex:none;--rar:#4a3c28;
  background:radial-gradient(circle at 50% 40%,rgba(120,100,150,.18),rgba(0,0,0,.5)),var(--tex-stone-dark);background-size:auto,6rem 6rem;image-rendering:pixelated;
  box-shadow:0 0 0 1px #000,inset 0 0 0 1px #000,inset 0 0 0 .14rem var(--rar),inset 0 0 0 .2rem rgba(0,0,0,.75),inset 0 0 .8rem rgba(0,0,0,.85);
}
.en-slot .en-ico{position:absolute;inset:.42rem;width:auto;height:auto}
.en-slot svg.en-ico{width:calc(100% - .84rem);height:calc(100% - .84rem)}
.en-slot .cnt{position:absolute;right:.3rem;bottom:.08rem;font-size:.9rem;color:#fff;text-shadow:var(--outline)}
.en-slot .key{position:absolute;left:.3rem;top:.06rem;font-size:.74rem;color:var(--gold-hi);text-shadow:var(--outline)}
.en-slot .eq{position:absolute;left:.26rem;top:.1rem;font-size:.66rem;letter-spacing:.05em;color:#0a0608;background:var(--gold);padding:0 .22rem;box-shadow:0 0 0 1px #000}
.en-slot.r-common{--rar:#6f6654}.en-slot.r-fine{--rar:#2f8a3a}.en-slot.r-rare{--rar:#2f62c8}.en-slot.r-relic{--rar:#a05cf0;box-shadow:0 0 0 1px #000,inset 0 0 0 1px #000,inset 0 0 0 .14rem var(--rar),inset 0 0 0 .2rem rgba(0,0,0,.75),inset 0 0 .9rem rgba(190,130,255,.45)}
.en-slot.click{pointer-events:auto;cursor:pointer}
.en-slot.click:hover{filter:brightness(1.35)}
.en-slot.sel::after{content:'';position:absolute;inset:-.14rem;border:.12rem solid var(--gold-hi);box-shadow:0 0 .6rem rgba(255,220,130,.75),inset 0 0 .4rem rgba(255,220,130,.45);pointer-events:none}
.en-slot.empty .en-ico{opacity:.16;filter:grayscale(1)}
.c-common{color:var(--common)}.c-fine{color:var(--fine)}.c-rare{color:var(--rare)}.c-relic{color:var(--relic);text-shadow:0 0 .5em rgba(200,140,255,.6),0 .08em 0 #000}
.en-parch .c-common{color:#3a2a18}.en-parch .c-fine{color:#1f6a26}.en-parch .c-rare{color:#1c48a8}.en-parch .c-relic{color:#7a2cc0;text-shadow:none}
.en-key{display:inline-block;min-width:1.7em;padding:0 .4em;margin:0 .15em;text-align:center;font-size:.86em;font-variant:normal;letter-spacing:0;color:var(--gold-hi);
  background:linear-gradient(180deg,#2a2234,#0e0a14);border-radius:.22em;box-shadow:0 0 0 1px #000,inset 0 0 0 1px rgba(210,170,96,.7),0 .14em 0 #000;text-shadow:none}
.en-scroll{overflow-y:auto;overflow-x:hidden;pointer-events:auto;scrollbar-width:thin;scrollbar-color:#7a5c2c #0c0810}
.en-scroll::-webkit-scrollbar{width:.6rem}
.en-scroll::-webkit-scrollbar-track{background:#0c0810;box-shadow:inset 0 0 0 1px #000}
.en-scroll::-webkit-scrollbar-thumb{background:linear-gradient(90deg,#a8843c,#5a4220);box-shadow:inset 0 0 0 1px #000}
.en-rule{display:block;width:22rem;height:1.1rem;margin:.3rem auto;color:var(--gold)}

/* ───────── HUD ───────── */
.en-hud{transition:opacity .3s}
.en-hud.off{opacity:0;visibility:hidden;transition:opacity .2s,visibility 0s .2s}
.en-vitals{position:absolute;left:1.3rem;top:1.2rem;display:flex;align-items:flex-start;gap:.75rem}
.en-medal{position:relative;width:4.3rem;height:4.3rem;border-radius:50%;display:grid;place-items:center;flex:none;
  background:radial-gradient(circle at 35% 28%,#6a5690,#241a38 55%,#07050c),var(--tex-stone);
  box-shadow:0 0 0 .12rem #0a0608,0 0 0 .3rem #7a5a26,0 0 0 .4rem #e0bc6c,0 0 0 .52rem #0a0608,0 .3rem .9rem rgba(0,0,0,.9),inset 0 0 .9rem rgba(0,0,0,.8)}
.en-medal b{font-size:1.95rem;font-weight:normal;color:var(--gold-hi);text-shadow:var(--outline);line-height:1}
.en-medal small{position:absolute;left:50%;bottom:-.62rem;transform:translateX(-50%);font-size:.62rem;letter-spacing:.2em;color:#0a0608;background:linear-gradient(180deg,#f0d488,#a8823a);padding:0 .4rem;box-shadow:0 0 0 1px #000}
.en-medal.pts::after{content:'+';position:absolute;right:-.3rem;top:-.3rem;width:1.3rem;height:1.3rem;border-radius:50%;display:grid;place-items:center;font-size:1rem;line-height:1;color:#1a0c00;background:radial-gradient(circle at 35% 30%,#fff2b0,#e0a020);box-shadow:0 0 0 1px #000,0 0 .6rem #ffc040;animation:en-throb 1.2s ease-in-out infinite}
.en-bars{display:flex;flex-direction:column;gap:.3rem;padding-top:.28rem}
.en-bar{position:relative;height:1.12rem;width:17rem;background:#060408;overflow:hidden;
  box-shadow:0 0 0 1px #000,0 0 0 .13rem #8a6a30,0 0 0 .2rem #0a0608,0 .2rem .5rem rgba(0,0,0,.85)}
.en-bar i{position:absolute;inset:0;transform-origin:0 50%;will-change:transform}
.en-bar .ghost{background:#f0e2a8;opacity:.8;transition:transform .55s ease-in .4s}
.en-bar .fill{transition:transform .1s linear;
  background-image:linear-gradient(180deg,rgba(255,255,255,.62) 0,rgba(255,255,255,.14) 24%,rgba(255,255,255,0) 44%,rgba(0,0,0,.5) 100%),var(--tex-grain);
  background-size:auto,4rem 4rem;image-rendering:pixelated;background-color:var(--c,#b3182a)}
.en-bar.hp{--c:#c01a2c}.en-bar.mp{--c:#2c5ee0;width:14rem}.en-bar.st{--c:#48a838;width:14rem;height:.8rem}
.en-bar.st b{display:none}
.en-bar b{position:absolute;inset:0;display:grid;place-items:center;font-weight:normal;font-size:.8rem;letter-spacing:.06em;color:#fff;text-shadow:var(--outline);line-height:1}
.en-bar::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0,transparent calc(10% - 1px),rgba(0,0,0,.42) calc(10% - 1px),rgba(0,0,0,.42) 10%);pointer-events:none}
.en-xp{position:relative;width:17rem;height:.42rem;background:#060408;overflow:hidden;box-shadow:0 0 0 1px #000,0 0 0 .1rem #5a4420,0 0 0 .16rem #0a0608}
.en-xp i{position:absolute;inset:0;transform-origin:0 50%;background:linear-gradient(180deg,#fff0b0,#d8a030 55%,#7a5210);transition:transform .4s ease-out}
.en-goldc{display:flex;align-items:center;gap:.35rem;margin-top:.1rem;font-size:1.05rem;color:var(--gold-hi);text-shadow:var(--outline)}
.en-goldc span{width:1.3rem;height:1.3rem;display:block}

.en-compass{position:absolute;top:.95rem;left:50%;width:34rem;height:2.4rem;margin-left:-17rem;overflow:hidden;
  background:linear-gradient(180deg,rgba(10,6,16,.82),rgba(10,6,16,.5));
  border-top:.1rem solid #a8843c;border-bottom:.1rem solid #a8843c;box-shadow:0 0 0 1px #000,inset 0 0 1rem #000;
  -webkit-mask-image:linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent);mask-image:linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent)}
.en-cstrip{position:absolute;left:0;top:0;height:100%;width:1px;will-change:transform}
.en-cm{position:absolute;top:0;height:100%;width:6rem;margin-left:-3rem;text-align:center}
.en-cm::before{content:'';position:absolute;left:50%;top:0;width:.1rem;margin-left:-.05rem;height:.42rem;background:#a8946c}
.en-cm.maj{font-size:1.25rem;line-height:2.5rem;padding-top:.12rem;color:var(--gold-hi);text-shadow:var(--outline);letter-spacing:.05em}
.en-cm.maj::before{height:.5rem;width:.14rem;background:var(--gold-hi)}
.en-cm.mid{font-size:.82rem;line-height:2.6rem;padding-top:.12rem;color:#b8a888;text-shadow:var(--outline)}
.en-cneedle{position:absolute;left:50%;top:.55rem;width:0;height:0;margin-left:-.42rem;border-left:.42rem solid transparent;border-right:.42rem solid transparent;border-top:.6rem solid #f3dc98;filter:drop-shadow(0 .1rem 0 #000)}
.en-cmk{position:absolute;left:50%;top:1.02rem;width:1.5rem;height:1.5rem;margin-left:-.75rem;will-change:transform}
.en-cmk svg{width:100%;height:100%;display:block}
.en-cmk.shr{width:1.15rem;height:1.15rem;margin-left:-.575rem;top:1.2rem;opacity:.9}
.en-cdist{position:absolute;left:50%;top:3.5rem;transform:translateX(-50%);font-size:.8rem;color:#ffe9a8;text-shadow:var(--outline);white-space:nowrap}

.en-tracker{position:absolute;right:1.4rem;top:1.3rem;width:20rem;text-align:right}
.en-tracker h4{font-variant:small-caps;letter-spacing:.14em;font-size:1.12rem;color:var(--gold-hi);text-shadow:var(--outline)}
.en-tracker h4 svg{width:.9em;height:.9em;vertical-align:-.08em;margin-right:.3em}
.en-tracker p{font-size:.98rem;text-shadow:var(--outline);color:#f0e8d4}
.en-tracker .rl{height:.14rem;margin:.22rem 0 .25rem auto;width:13rem;background:linear-gradient(90deg,transparent,#c9a45c);box-shadow:0 1px 0 #000}

.en-hotbar{position:absolute;left:50%;bottom:1.15rem;transform:translateX(-50%);display:flex;align-items:flex-end;gap:.5rem}
.en-hotbar .en-slot{width:3.5rem;height:3.5rem}
.en-hotbar .en-spell{width:4.5rem;height:4.5rem;margin-right:.7rem}
.en-spell .cd{position:absolute;inset:.2rem;background:conic-gradient(rgba(4,2,10,.82) calc(var(--cd,0)*1turn),transparent 0);pointer-events:none}
.en-spell .cost{position:absolute;right:.3rem;bottom:.08rem;font-size:.86rem;color:#9cc4ff;text-shadow:var(--outline)}
.en-spell .cds{position:absolute;inset:0;display:grid;place-items:center;font-size:1.5rem;color:#fff;text-shadow:var(--outline)}
.en-spell.nomana .en-ico{filter:grayscale(.9) brightness(.6)}
.en-spellname{position:absolute;left:0;bottom:4.7rem;width:4.5rem;text-align:center;font-size:.78rem;white-space:nowrap;display:flex;justify-content:center;color:#d8ccff;text-shadow:var(--outline);font-variant:small-caps;letter-spacing:.08em}

.en-prompt{position:absolute;left:50%;bottom:23%;transform:translateX(-50%);padding:.34rem 1.5rem;font-size:1.2rem;white-space:nowrap;text-shadow:var(--outline);
  background:linear-gradient(90deg,transparent,rgba(8,5,14,.82) 16%,rgba(8,5,14,.82) 84%,transparent);border-top:1px solid rgba(201,164,92,.65);border-bottom:1px solid rgba(201,164,92,.65);
  opacity:0;transition:opacity .15s}
.en-prompt.on{opacity:1}
.en-prompt em{font-style:normal;color:var(--gold-hi);font-variant:small-caps;letter-spacing:.1em}
.en-prompt i{font-style:normal;color:#8a7a5c;margin:0 .35em}
.en-lockhint{position:absolute;left:50%;bottom:6.2rem;transform:translateX(-50%);font-size:.92rem;color:#d8ccb0;text-shadow:var(--outline);opacity:0;transition:opacity .4s;font-style:italic}
.en-lockhint.on{opacity:.9}

.en-boss{position:absolute;left:50%;top:4.9rem;width:40rem;margin-left:-20rem;text-align:center;opacity:0;transition:opacity .6s}
.en-boss.on{opacity:1}
.en-boss .nm{font-size:1.4rem;font-variant:small-caps;letter-spacing:.3em;margin-right:-.3em;color:#f4e6c8;text-shadow:var(--outline)}
.en-boss .en-bar{width:100%;height:1.05rem;margin-top:.2rem;--c:#a8121e;box-shadow:0 0 0 1px #000,0 0 0 .14rem #8a6a30,0 0 0 .22rem #0a0608,0 0 1rem rgba(160,10,20,.5)}
.en-boss .en-bar::after{background:repeating-linear-gradient(90deg,transparent 0,transparent calc(5% - 1px),rgba(0,0,0,.42) calc(5% - 1px),rgba(0,0,0,.42) 5%)}
.en-boss .cap{position:absolute;top:1.62rem;width:1.5rem;height:1.5rem;background:#e0bc6c;transform:rotate(45deg);box-shadow:0 0 0 1px #000,inset 0 0 0 .2rem #7a5a26,inset 0 0 0 .32rem #b3182a}
.en-boss .cap.l{left:-1rem}.en-boss .cap.r{right:-1rem}

.en-lowhp{position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 42%,rgba(150,0,12,.6) 100%);opacity:0;--lv:0}
.en-lowhp.on{animation:en-lowhp 1.15s ease-in-out infinite}
@keyframes en-lowhp{0%,100%{opacity:calc(var(--lv)*.5)}50%{opacity:var(--lv)}}
@keyframes en-throb{0%,100%{transform:scale(1)}50%{transform:scale(1.18)}}
@keyframes en-spin{to{transform:rotate(360deg)}}

/* ───────── world-space ───────── */
.en-ebar{position:absolute;left:0;top:0;width:7rem;margin-left:-3.5rem;text-align:center;will-change:transform;display:none}
.en-ebar.on{display:block}
.en-ebar span{display:block;font-size:.82rem;line-height:1.1;white-space:nowrap;text-shadow:var(--outline);color:#f0e4c8;margin-bottom:.14rem;font-variant:small-caps;letter-spacing:.06em}
.en-ebar.lock span{color:#ffe9a8}
.en-ebar .tr{position:relative;height:.44rem;margin:0 .6rem;background:#060408;box-shadow:0 0 0 1px #000,0 0 0 .1rem #6a4e22,0 0 0 .15rem #000;overflow:hidden}
.en-ebar .tr i{position:absolute;inset:0;transform-origin:0 50%;background:linear-gradient(180deg,#ff8a7a,#c01a2c 45%,#5a0810)}
.en-ebar .tr i.g{background:#f0e2a8;transition:transform .5s ease-in .3s}
.en-dmg{position:absolute;left:0;top:0;will-change:transform;display:none}
.en-dmg.on{display:block}
.en-dmg b{position:absolute;left:0;top:0;transform:translate(-50%,-50%);white-space:nowrap;font-size:1.55rem;font-weight:bold;color:#fff;text-shadow:var(--outline);will-change:transform,opacity}
.en-dmg.crit b{font-size:2.3rem;color:#ffd84a}
.en-dmg.heal b{color:#6cf07a}
.en-dmg.player b{color:#ff4a3a;font-size:1.8rem}
.en-dmg.block b{color:#b8c4d8;font-size:1.25rem;font-weight:normal;font-style:italic}
.en-reticle{position:absolute;left:0;top:0;width:3.2rem;height:3.2rem;margin:-1.6rem 0 0 -1.6rem;will-change:transform;display:none}
.en-reticle.on{display:block}
.en-reticle svg{width:100%;height:100%;display:block;animation:en-spin 5s linear infinite}

/* ───────── toasts & banners ───────── */
.en-toasts{position:absolute;left:50%;bottom:6.6rem;width:44rem;margin-left:-22rem;display:flex;flex-direction:column-reverse;align-items:center;gap:.28rem}
.en-toast{display:none;align-items:center;gap:.5rem;padding:.24rem 2.2rem;font-size:1.06rem;white-space:nowrap;text-shadow:var(--outline);
  background:linear-gradient(90deg,transparent,rgba(8,5,14,.86) 18%,rgba(8,5,14,.86) 82%,transparent);
  border-top:1px solid rgba(201,164,92,.5);border-bottom:1px solid rgba(201,164,92,.5);opacity:0;transform:translateY(.5rem);transition:opacity .22s,transform .22s}
.en-toast.live{display:flex}
.en-toast.on{opacity:1;transform:none}
.en-toast .ic{width:1.5rem;height:1.5rem;flex:none}
.en-toast.item{color:#f4ecd8}.en-toast.quest{color:#ffe08a}.en-toast.warn{color:#ff9a8a}
.en-banner{position:absolute;left:0;right:0;top:17%;text-align:center;opacity:0}
.en-banner.on{animation:en-banner 4.8s ease both}
.en-banner .kick{font-variant:small-caps;letter-spacing:.5em;margin-right:-.5em;font-size:1.05rem;color:var(--gold-hi);text-shadow:var(--outline)}
.en-banner h1{font-size:4rem;letter-spacing:.24em;margin-right:-.24em;text-transform:uppercase;color:#fff;line-height:1.15;
  text-shadow:0 0 .1em #000,.05em .05em 0 #000,-.05em .05em 0 #000,.05em -.05em 0 #000,-.05em -.05em 0 #000,0 .09em 0 #000,0 0 .6em rgba(0,0,0,.8)}
.en-banner p{font-style:italic;font-size:1.3rem;color:#f0e6cc;text-shadow:var(--outline)}
.en-banner .en-rule{width:30rem;height:1.5rem;color:#f3dc98;filter:drop-shadow(0 .1rem 0 #000) drop-shadow(0 0 .2rem #000)}
.en-banner.quest{top:22%}
.en-banner.quest h1{font-size:2.5rem;letter-spacing:.14em;text-transform:none;font-variant:small-caps;color:#ffe9a8}
.en-banner.level h1{font-size:3.4rem;color:#ffe48a;text-shadow:0 0 .1em #000,.05em .05em 0 #000,-.05em .05em 0 #000,.05em -.05em 0 #000,-.05em -.05em 0 #000,0 .09em 0 #000,0 0 .7em rgba(255,190,60,.8)}
@keyframes en-banner{0%{opacity:0;transform:translateY(.6rem) scale(1.04)}14%{opacity:1;transform:none}78%{opacity:1}100%{opacity:0}}

/* ───────── dialog ───────── */
.en-dialog{position:absolute;left:50%;bottom:1.8rem;width:66rem;margin-left:-33rem;pointer-events:auto;opacity:0;transform:translateY(1rem);transition:opacity .2s,transform .2s}
.en-dialog.on{opacity:1;transform:none}
.en-nameplate{position:relative;z-index:1;display:inline-block;margin-left:9.4rem;margin-bottom:-.75rem;padding:.18rem 1.8rem;font-size:1.3rem;font-variant:small-caps;letter-spacing:.16em;color:var(--gold-hi);text-shadow:0 .08em 0 #000;
  background:linear-gradient(180deg,rgba(255,230,170,.14),rgba(0,0,0,.3)),var(--tex-stone);background-size:auto,7rem 7rem;image-rendering:pixelated;
  box-shadow:0 0 0 1px #000,inset 0 0 0 1px #000,inset 0 0 0 .14rem #a8843c,inset 0 0 0 .2rem #000,0 .2rem .5rem rgba(0,0,0,.8)}
.en-dlg-box{display:flex;gap:.8rem;padding:.5rem}
.en-portrait{width:8rem;height:8rem;flex:none;box-shadow:0 0 0 1px #000,0 0 0 .14rem #a8843c,0 0 0 .22rem #000,inset 0 0 1rem #000;overflow:hidden;image-rendering:pixelated}
.en-portrait svg{width:100%;height:100%;display:block}
.en-dlg-parch{position:relative;flex:1;min-height:9.6rem;padding:.8rem 1.3rem 1.4rem;font-size:1.2rem;line-height:1.38}
.en-dlg-text .rest{visibility:hidden}
.en-dlg-opts{list-style:none;margin:.55rem 0 0;padding:0;opacity:0;transition:opacity .25s;pointer-events:none}
.en-dlg-opts.on{opacity:1;pointer-events:auto}
.en-dlg-opts li{padding:.08rem .6rem;cursor:pointer;color:#4a2410;border-left:.2rem solid transparent}
.en-dlg-opts li b{font-weight:normal;color:#8a2412;margin-right:.5em;font-variant:small-caps}
.en-dlg-opts li.sel{background:linear-gradient(90deg,rgba(120,50,16,.3),transparent);color:#7a0c12;border-left-color:#8a2412}
.en-dlg-opts li.dis{opacity:.42;cursor:default;font-style:italic}
.en-dlg-hint{position:absolute;right:1.1rem;bottom:.35rem;font-size:.8rem;color:#6a4a2a;font-style:italic}
.en-dlg-hint.more::after{content:' \\25BC';font-style:normal;animation:en-throb 1s infinite;display:inline-block}

/* ───────── pause menu ───────── */
.en-menu,.en-shop{position:absolute;inset:0;display:grid;place-items:center;pointer-events:auto;background:radial-gradient(ellipse at center,rgba(6,4,12,.5),rgba(2,1,6,.92))}
.en-menu-frame{width:84rem;height:47.5rem;display:flex;flex-direction:column}
.en-tabs{display:flex;gap:.25rem;padding:0 1.6rem;position:relative;z-index:1;margin-bottom:-.5rem}
.en-tab{position:relative;padding:.3rem 1.25rem .65rem;font-variant:small-caps;letter-spacing:.14em;font-size:1.08rem;color:#a89878!important;text-shadow:0 .08em 0 #000;
  background:linear-gradient(180deg,rgba(255,230,170,.08),rgba(0,0,0,.5)),var(--tex-stone-dark)!important;background-size:auto,7rem 7rem!important;image-rendering:pixelated;
  box-shadow:0 0 0 1px #000,inset 0 0 0 1px #000,inset 0 0 0 .13rem #5a4420,inset 0 0 0 .19rem #000;transform:translateY(.25rem);transition:transform .1s}
.en-tab:hover{color:#f0e0b8!important}
.en-tab.sel{color:var(--gold-hi)!important;transform:none;background:linear-gradient(180deg,rgba(255,230,170,.2),rgba(0,0,0,.2)),var(--tex-stone)!important;box-shadow:0 0 0 1px #000,inset 0 0 0 1px #000,inset 0 0 0 .13rem #c9a45c,inset 0 0 0 .19rem #000}
.en-tab .en-key{font-size:.7em;margin-left:.5em;vertical-align:.1em}
.en-menu-title{margin-left:auto;align-self:center;font-size:1.5rem;letter-spacing:.4em;color:var(--gold);text-shadow:var(--outline);padding-bottom:.5rem;font-variant:small-caps}
.en-menu-body{flex:1;min-height:0}
.en-page{position:absolute;inset:.5rem;display:none;gap:.8rem}
.en-page.on{display:flex}
.en-col{display:flex;flex-direction:column;gap:.6rem;min-height:0}
.en-box{padding:.7rem .9rem}

/* inventory */
.en-doll{width:17rem;flex:none;align-items:center}
.en-doll-fig{position:relative;width:15.4rem;height:21rem}
.en-doll-fig>svg{position:absolute;left:50%;top:.6rem;width:10rem;height:19.8rem;margin-left:-5rem;opacity:.5}
.en-doll-fig .en-slot{position:absolute}
.en-doll-fig .lbl{position:absolute;left:50%;transform:translateX(-50%);bottom:-1.15rem;font-size:.7rem;letter-spacing:.1em;white-space:nowrap;color:#b8a888;font-variant:small-caps}
.en-stats-mini{width:100%;font-size:.95rem}
.en-kv{display:flex;justify-content:space-between;gap:.5rem;padding:.1rem 0;border-bottom:1px dotted rgba(200,170,110,.22)}
.en-kv b{font-weight:normal;color:#fff3d0}
.en-parch .en-kv{border-bottom-color:rgba(70,40,10,.3)}.en-parch .en-kv b{color:#4a1408}
.en-filters{display:flex;gap:.25rem;flex-wrap:wrap}
.en-grid{display:grid;grid-template-columns:repeat(8,4.1rem);gap:.36rem;padding:.5rem;align-content:start;flex:1;min-height:0}
.en-detail{width:22.5rem;flex:none;padding:1rem 1.1rem;display:flex;flex-direction:column;gap:.5rem;min-height:0}
.en-detail .top{display:flex;gap:.8rem;align-items:center}
.en-detail .top .en-slot{width:4.6rem;height:4.6rem}
.en-detail h3{font-size:1.35rem;line-height:1.15}
.en-detail .ty{font-size:.86rem;font-variant:small-caps;letter-spacing:.12em;color:#6a4a2a}
.en-detail .desc{font-style:italic;font-size:1rem;line-height:1.35;color:#3a2412}
.en-detail .stats{font-size:1rem}
.en-detail .acts{display:flex;flex-wrap:wrap;gap:.4rem;margin-top:auto}
.en-detail .empty{margin:auto;text-align:center;font-style:italic;color:#6a4a2a}
.en-div{height:.12rem;background:linear-gradient(90deg,transparent,rgba(90,50,16,.7),transparent);margin:.1rem 0}

/* character */
.en-attr{display:flex;align-items:center;gap:.7rem;padding:.45rem .2rem;border-bottom:1px dotted rgba(200,170,110,.22)}
.en-attr .nm{width:6.4rem;font-variant:small-caps;letter-spacing:.12em;font-size:1.2rem;color:var(--gold-hi)}
.en-attr .val{width:2.6rem;text-align:center;font-size:1.6rem;color:#fff;text-shadow:var(--outline)}
.en-attr .ds{flex:1;font-size:.9rem;color:#b8a888;font-style:italic}
.en-attr .en-btn{min-width:2.1rem;padding:0;font-size:1.3rem}
.en-pts{font-size:1.05rem;color:#ffe08a;text-shadow:0 0 .6em rgba(255,190,60,.6)}

/* journal & spells */
.en-list{width:27rem;flex:none;padding:.5rem}
.en-li{display:flex;align-items:center;gap:.5rem;padding:.34rem .6rem;cursor:pointer;border-left:.2rem solid transparent;font-size:1.04rem;pointer-events:auto}
.en-li:hover{background:rgba(255,220,150,.07)}
.en-li.sel{background:linear-gradient(90deg,rgba(201,164,92,.26),transparent);border-left-color:var(--gold-hi);color:#fff}
.en-li .gl{width:1.1rem;height:1.1rem;flex:none}
.en-li .gl svg{width:100%;height:100%;display:block}
.en-li.done{color:#8a8070;text-decoration:line-through;text-decoration-color:rgba(138,128,112,.5)}
.en-li .tag{margin-left:auto;font-size:.72rem;letter-spacing:.1em;font-variant:small-caps;color:#0a0608;background:var(--gold);padding:0 .35rem;box-shadow:0 0 0 1px #000;text-decoration:none}
.en-li .en-slot{width:2.9rem;height:2.9rem}
.en-group{font-variant:small-caps;letter-spacing:.2em;font-size:.85rem;color:#a8946c;padding:.5rem .6rem .15rem;border-bottom:1px solid rgba(200,170,110,.25);margin-bottom:.2rem}
.en-read{flex:1;padding:1.3rem 1.6rem;display:flex;flex-direction:column;gap:.6rem;min-height:0}
.en-read h2{font-size:1.9rem;color:#5a1408;line-height:1.1}
.en-read .obj{font-size:1.12rem;padding:.4rem .7rem;background:rgba(90,40,10,.12);border-left:.2rem solid #8a2412}
.en-read .sum{font-size:1.08rem;line-height:1.45;font-style:italic}
.en-read .rw{margin-top:auto;font-size:1rem}
.en-read .rw b,.en-read .gv b{font-weight:normal;font-variant:small-caps;letter-spacing:.1em;color:#5a1408}

/* map */
.en-mapwrap{position:relative;height:100%;aspect-ratio:1;flex:none;box-shadow:0 0 0 1px #000,0 0 0 .16rem #8a6a30,0 0 0 .24rem #000,inset 0 0 3rem rgba(60,30,8,.8);overflow:hidden;background:#b89c6a}
.en-mapwrap canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;display:block}
.en-mapwrap::after{content:'';position:absolute;inset:0;box-shadow:inset 0 0 3.5rem rgba(50,24,6,.85);pointer-events:none}
.en-mk{position:absolute;width:1.5rem;height:1.5rem;margin:-.75rem 0 0 -.75rem;pointer-events:none;z-index:1}
.en-mk svg{width:100%;height:100%;display:block}
.en-mk.shr{width:1.2rem;height:1.2rem;margin:-.6rem 0 0 -.6rem}
.en-mk.shr.cur{filter:drop-shadow(0 0 .3rem #7fe8ff)}
.en-mk.me{width:1.7rem;height:1.7rem;margin:-.85rem 0 0 -.85rem;z-index:2}
.en-mk.qm{animation:en-throb 1.2s ease-in-out infinite}
.en-maplegend{flex:1;padding:1rem 1.2rem;display:flex;flex-direction:column;gap:.45rem;min-height:0}
.en-maplegend .row{display:flex;align-items:center;gap:.6rem;font-size:1rem}
.en-maplegend .row span{width:1.3rem;height:1.3rem;flex:none}
.en-maplegend .row span svg{width:100%;height:100%;display:block}
.en-maplegend .reg{font-size:1.02rem;padding:.12rem 0}
.en-maplegend .reg i{font-style:italic;font-size:.86rem;color:#6a4a2a;display:block;line-height:1.15}
.en-maplegend .reg.unk{color:#8a7458;font-style:italic}
.en-maplegend .reg.here b{color:#8a1408}
.en-maplegend .reg b{font-weight:normal;font-variant:small-caps;letter-spacing:.1em}
.en-mapbusy{position:absolute;inset:0;display:grid;place-items:center;font-style:italic;color:#3a2412;font-size:1.2rem;z-index:3}

/* system */
.en-sys{width:24rem;flex:none;padding:1.2rem;gap:.6rem}
.en-sys .en-btn{width:100%;min-height:2.5rem;font-size:1.12rem}
.en-opt{padding:.9rem 1.1rem;gap:.85rem;width:27rem;flex:none}
.en-optrow{display:flex;align-items:center;gap:.8rem;font-size:1rem}
.en-optrow label{width:6.2rem;font-variant:small-caps;letter-spacing:.12em;color:var(--gold-hi)}
.en-optrow output{width:2.6rem;text-align:right;color:#fff}
.en-range{-webkit-appearance:none;appearance:none;flex:1;height:.6rem;background:#060408;box-shadow:0 0 0 1px #000,0 0 0 .1rem #6a4e22,0 0 0 .16rem #000;outline:none;pointer-events:auto;cursor:pointer;margin:0}
.en-range::-webkit-slider-thumb{-webkit-appearance:none;width:.9rem;height:1.5rem;background:linear-gradient(180deg,#fff0b8,#c9a45c 50%,#6a4e22);box-shadow:0 0 0 1px #000,0 .1rem .2rem #000;border-radius:.1rem;cursor:pointer}
.en-range::-moz-range-thumb{width:.9rem;height:1.5rem;background:linear-gradient(180deg,#fff0b8,#c9a45c 50%,#6a4e22);border:1px solid #000;border-radius:.1rem;cursor:pointer}
.en-seg{display:flex;gap:.25rem;flex:1}
.en-seg .en-btn{flex:1;padding:.1rem .2rem;min-height:1.8rem;font-size:.9rem}
.en-controls{flex:1;padding:1rem 1.3rem;min-height:0}
.en-ctl{display:grid;grid-template-columns:auto 1fr;gap:.28rem 1rem;font-size:1rem;align-items:center}
.en-ctl dt{text-align:right;white-space:nowrap}
.en-ctl dd{margin:0;color:#3a2412}
.en-parch .en-key{color:#fff3d0}
.en-confirm{position:absolute;inset:0;display:grid;place-items:center;background:rgba(2,1,6,.72);z-index:5;pointer-events:auto}
.en-confirm .en-panel{padding:1.2rem 2rem;text-align:center;max-width:34rem}
.en-confirm p{font-size:1.2rem;margin-bottom:1rem}
.en-confirm .row{display:flex;gap:.8rem;justify-content:center}

/* shop */
.en-shop-frame{width:80rem;height:44rem;display:flex;flex-direction:column;gap:.5rem;padding:.6rem}
.en-shop-head{display:flex;align-items:baseline;gap:1rem;padding:0 .6rem}
.en-shop-head h2{font-size:1.7rem;font-variant:small-caps;letter-spacing:.18em;color:var(--gold-hi);text-shadow:var(--outline)}
.en-shop-head .gd{margin-left:auto;display:flex;align-items:center;gap:.4rem;font-size:1.3rem;color:var(--gold-hi)}
.en-shop-head .gd span{width:1.5rem;height:1.5rem}
.en-shop-cols{flex:1;display:flex;gap:.6rem;min-height:0}
.en-shop-col{flex:1;display:flex;flex-direction:column;min-height:0;min-width:0}
.en-shop-col .en-list{width:auto;flex:1;min-height:0}
.en-shop-col .hd{padding:.3rem .8rem;font-variant:small-caps;letter-spacing:.2em;color:#a8946c;font-size:.95rem}
.en-li .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.en-li .q{color:#b8a888;font-size:.9rem;width:2.6rem;text-align:right}
.en-li .pr{width:5rem;text-align:right;color:var(--gold-hi);white-space:nowrap}
.en-li .pr.no{color:#c85a4a}
.en-shop .en-detail{width:23rem}

/* tooltip */
.en-tip{position:absolute;left:0;top:0;z-index:20;max-width:21rem;padding:.6rem .8rem;pointer-events:none;display:none;font-size:.95rem;will-change:transform}
.en-tip.on{display:block}
.en-tip h5{margin:0;font-size:1.1rem;font-weight:normal}
.en-tip .ty{font-size:.78rem;font-variant:small-caps;letter-spacing:.12em;color:#6a4a2a}
.en-tip .desc{font-style:italic;margin-top:.3rem;color:#3a2412}

/* ───────── full-screen moments ───────── */
.en-screen{position:absolute;inset:0;pointer-events:auto;display:none}
.en-screen.live{display:flex}
.en-loading{flex-direction:column;align-items:center;justify-content:center;background:#04020a;gap:1.2rem;transition:opacity .6s}
.en-loading.out{opacity:0;pointer-events:none}
.en-loading h1{font-size:3.2rem;letter-spacing:.4em;margin-right:-.4em;color:#c9a45c;text-shadow:0 0 1em rgba(140,80,255,.5)}
.en-loading .en-bar{width:26rem;height:.9rem;--c:#7a4ae0}
.en-loading p{font-style:italic;color:#a89878;min-height:1.4em}

.en-title{flex-direction:column;align-items:center;justify-content:center;opacity:0;transition:opacity 1s;
  background:radial-gradient(ellipse at 50% 38%,rgba(4,2,10,.05) 0,rgba(4,2,10,.45) 48%,rgba(2,1,6,.93) 100%)}
.en-title.on{opacity:1}
.en-title::before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(2,1,6,.7),transparent 22%,transparent 62%,rgba(2,1,6,.9));pointer-events:none}
.en-title>*{position:relative}
.en-logo{position:relative;z-index:0;font-size:9.4rem;line-height:1;letter-spacing:.17em;margin:0 -.17em .1rem 0;text-transform:uppercase;white-space:nowrap}
.en-logo .bk{position:absolute;left:0;top:0;z-index:-1;display:inline-block;color:#000;-webkit-text-stroke:.085em #000;
  text-shadow:0 .055em 0 #000,0 .09em .04em #000,0 0 .45em rgba(150,80,255,.7),0 0 1.2em rgba(120,40,220,.45)}
.en-logo .fr{display:inline-block;background:linear-gradient(180deg,#fffbe8 4%,#f6e3a4 26%,#d0a652 47%,#6e4a1c 54%,#e8c880 62%,#b88a3c 80%,#5a3c14 98%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.en-logo .cap{font-size:1.24em;line-height:.8}
.en-tagline{font-style:italic;font-size:1.5rem;color:#fff;text-shadow:var(--outline);letter-spacing:.04em}
.en-title .en-rule{width:34rem;height:1.6rem;color:#e6c878;margin:.5rem auto .2rem;filter:drop-shadow(0 .1rem 0 #000)}
.en-tmenu{display:flex;flex-direction:column;align-items:center;gap:.2rem;margin-top:2.2rem;min-height:14rem}
.en-tmenu button{position:relative;padding:.22rem 2.6rem;font-size:1.65rem;font-variant:small-caps;letter-spacing:.22em;color:#cfc4a8;text-shadow:var(--outline);transition:color .12s,letter-spacing .15s}
.en-tmenu button::before,.en-tmenu button::after{content:'';position:absolute;top:50%;width:.62rem;height:.62rem;margin-top:-.31rem;background:#f3dc98;transform:rotate(45deg) scale(0);box-shadow:0 0 0 1px #000,0 0 .6rem #ffcf70;transition:transform .15s}
.en-tmenu button::before{left:.7rem}.en-tmenu button::after{right:.7rem}
.en-tmenu button.sel{color:#fff6d8;letter-spacing:.28em}
.en-tmenu button.sel::before,.en-tmenu button.sel::after{transform:rotate(45deg) scale(1)}
.en-tmenu button.dis{color:#5c5648;pointer-events:none}
.en-tfoot{position:absolute!important;left:0;right:0;bottom:1.1rem;text-align:center;font-size:.86rem;color:#8a8070;letter-spacing:.12em;text-shadow:var(--outline)}
.en-tpanel{position:absolute!important;inset:0;display:none;place-items:center;background:rgba(2,1,6,.6)}
.en-tpanel.on{display:grid}
.en-tpanel .en-panel{width:46rem;max-height:42rem;padding:.6rem;display:flex;flex-direction:column;gap:.6rem}
.en-tpanel .en-parch{padding:1.2rem 1.6rem;font-size:1.1rem;line-height:1.5}
.en-tpanel .en-parch p+p{margin-top:.7rem}
.en-tpanel .en-btn{align-self:center}

.en-death{flex-direction:column;align-items:center;justify-content:center;gap:1.4rem;background:radial-gradient(ellipse at center,rgba(40,0,4,.35),rgba(6,0,2,.92));opacity:0;transition:opacity 2.4s}
.en-death.on{opacity:1}
.en-death h1{font-size:6.4rem;letter-spacing:.3em;margin-right:-.3em;color:#a8121e;opacity:0;transform:scale(.92);transition:opacity 3s ease .5s,transform 7s ease-out .5s,letter-spacing 7s ease-out .5s;
  text-shadow:0 0 .08em #000,.04em .04em 0 #000,-.04em .04em 0 #000,.04em -.04em 0 #000,-.04em -.04em 0 #000,0 0 .7em rgba(220,20,30,.55)}
.en-death.on h1{opacity:1;transform:none;letter-spacing:.36em}
.en-death .en-rule{width:30rem;color:#7a1018;opacity:0;transition:opacity 2s ease 2.2s}
.en-death.on .en-rule{opacity:1}
.en-death p{font-size:1.25rem;font-style:italic;color:#d8c8b0;text-shadow:var(--outline);opacity:0;transition:opacity 1s}
.en-death p.on{opacity:1;animation:en-blink 2.4s ease-in-out infinite}
@keyframes en-blink{0%,100%{opacity:1}50%{opacity:.45}}

.en-ending{flex-direction:column;align-items:center;justify-content:center;background:rgba(3,2,8,0);transition:background 3s}
.en-ending.on{background:rgba(3,2,8,.86)}
.en-ending .ln{position:absolute;left:10%;right:10%;top:50%;transform:translateY(-50%);text-align:center;font-size:2rem;line-height:1.5;color:#f6eeda;text-shadow:var(--outline);opacity:0;transition:opacity 1.4s}
.en-ending .ln.on{opacity:1}
.en-ending .ln.big{font-size:6rem;letter-spacing:.3em;margin-right:-.3em;color:#f3dc98;text-shadow:var(--outline),0 0 .6em rgba(255,200,90,.6)}
.en-ending .skip{position:absolute;right:1.6rem;bottom:1.2rem;font-size:.9rem;color:#8a8070;font-style:italic;text-shadow:var(--outline)}
`;

let injected = false;

/** Injects the stylesheet and returns the root element class contract. Idempotent. */
export function injectStyles(root: HTMLElement): void {
  if (!injected) {
    injected = true;
    const style = document.createElement('style');
    style.setAttribute('data-evernight-ui', '');
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  const tex = makeUiTextures();
  const url = (s: string) => (s ? `url("${s}")` : 'none');
  root.style.setProperty('--tex-stone', url(tex.stone));
  root.style.setProperty('--tex-stone-dark', url(tex.stoneDark));
  root.style.setProperty('--tex-parch', url(tex.parchment));
  root.style.setProperty('--tex-frame', url(tex.frame));
  root.style.setProperty('--tex-grain', url(tex.grain));
}
