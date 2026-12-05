// The list of stickers made from one face photo.
//
// `face` holds the settings sent to the AI model (fofr/expression-editor on Replicate).
// Allowed ranges: rotate_pitch/yaw/roll -20..20, blink -20..5, eyebrow -10..15,
// wink 0..25, pupil_x/pupil_y -15..15, aaa -30..120, eee -20..15, woo -20..15, smile -0.3..1.3
//
// `demo` holds the look used in free demo mode (no AI): a tilt, a colour tint and an emoji.
//
// Animated stickers have `frames`: a list of face settings that are played in a loop.
// Each frame is one AI call, so an animated sticker costs more than a static one.
//
// Add, remove or edit entries freely. A WhatsApp pack holds at most 30 stickers, and
// static and animated stickers must be in separate packs (the app splits them for you).

const EXPRESSIONS = [
  // ---------- static ----------
  { id: 'laugh', caption: 'هههههه', emoji: ['😂'], face: { smile: 1.3, aaa: 60, eee: 10, blink: -8 }, demo: { rotate: -6, emoji: '😂' } },
  { id: 'smile', caption: 'تمام', emoji: ['😊'], face: { smile: 1 }, demo: { rotate: 0, emoji: '😊' } },
  { id: 'big_grin', caption: 'حبيبي', emoji: ['😁'], face: { smile: 1.2, eee: 14 }, demo: { rotate: 5, emoji: '😁' } },
  { id: 'wink', caption: 'فاهمني؟', emoji: ['😉'], face: { wink: 22, smile: 0.8 }, demo: { rotate: -8, emoji: '😉' } },
  { id: 'shock', caption: 'ايه ده!', emoji: ['😮'], face: { aaa: 110, eyebrow: 15, blink: 5 }, demo: { rotate: 0, emoji: '😱', tint: '#ffe066' } },
  { id: 'surprised', caption: 'بجد؟', emoji: ['😯'], face: { woo: 15, eyebrow: 12, blink: 4 }, demo: { rotate: 6, emoji: '😯' } },
  { id: 'sad', caption: 'زعلان', emoji: ['😢'], face: { smile: -0.3, eyebrow: -6, rotate_pitch: 8, blink: -4 }, demo: { rotate: 0, emoji: '😢', tint: '#5c7cfa' } },
  { id: 'angry', caption: 'انا متضايق', emoji: ['😠'], face: { eyebrow: -10, smile: -0.3, eee: -10, blink: -3 }, demo: { rotate: 0, emoji: '😡', tint: '#ff6b6b' } },
  { id: 'thinking', caption: 'استنى افكر', emoji: ['🤔'], face: { pupil_x: 10, pupil_y: -10, rotate_roll: 10, woo: 6 }, demo: { rotate: 10, emoji: '🤔' } },
  { id: 'side_eye', caption: 'امممم', emoji: ['🙄'], face: { pupil_x: -15, eyebrow: -3, smile: 0.2, rotate_yaw: 10 }, demo: { rotate: -4, emoji: '👀' } },
  { id: 'eye_roll', caption: 'يا سلام', emoji: ['🙄'], face: { pupil_y: -15, eyebrow: 6, smile: -0.1 }, demo: { rotate: 4, emoji: '🙄' } },
  { id: 'sleepy', caption: 'هنام', emoji: ['😴'], face: { blink: -20, rotate_roll: -12, aaa: 15 }, demo: { rotate: -14, emoji: '😴', tint: '#748ffc' } },
  { id: 'kiss', caption: 'بوسة', emoji: ['😘'], face: { woo: 15, wink: 18 }, demo: { rotate: 8, emoji: '😘' } },
  { id: 'love', caption: 'بحبك', emoji: ['😍'], face: { smile: 1.1, eyebrow: 8 }, demo: { rotate: -5, emoji: '😍', tint: '#ff8fab' } },
  { id: 'cool', caption: 'روقان', emoji: ['😎'], face: { smile: 0.5, rotate_yaw: -12, blink: -6 }, demo: { rotate: -10, emoji: '😎' } },
  { id: 'cry', caption: 'هعيط', emoji: ['😭'], face: { blink: -18, aaa: 50, smile: -0.3, eyebrow: -8 }, demo: { rotate: 0, emoji: '😭', tint: '#4dabf7' } },
  { id: 'scared', caption: 'يا نهار!', emoji: ['😨'], face: { aaa: 80, eyebrow: 14, pupil_x: 12, blink: 5 }, demo: { rotate: 12, emoji: '😨' } },
  { id: 'confused', caption: 'مش فاهم', emoji: ['😕'], face: { rotate_roll: 15, eyebrow: 10, woo: 5, smile: -0.2 }, demo: { rotate: 15, emoji: '😕' } },
  { id: 'smirk', caption: 'اه طبعا', emoji: ['😏'], face: { smile: 0.6, rotate_yaw: 12, pupil_x: 10, eyebrow: 4 }, demo: { rotate: 6, emoji: '😏' } },
  { id: 'disgust', caption: 'ايه القرف ده', emoji: ['🤢'], face: { eee: -20, eyebrow: -8, rotate_yaw: -15 }, demo: { rotate: -6, emoji: '🤢', tint: '#69db7c' } },
  { id: 'proud', caption: 'انا جامد', emoji: ['😤'], face: { rotate_pitch: -15, smile: 0.7, blink: -4 }, demo: { rotate: 0, emoji: '💪' } },
  { id: 'nervous', caption: 'هيييه', emoji: ['😬'], face: { eee: 15, smile: 0.3, eyebrow: 8, pupil_x: -8 }, demo: { rotate: -4, emoji: '😬' } },
  { id: 'look_up', caption: 'يا رب', emoji: ['🙏'], face: { pupil_y: -15, rotate_pitch: -12, smile: 0.3 }, demo: { rotate: 0, emoji: '🙏' } },
  { id: 'good_morning', caption: 'صباح الخير', emoji: ['☀️'], face: { smile: 0.9, eyebrow: 6, rotate_roll: -8 }, demo: { rotate: -6, emoji: '☀️', tint: '#ffd43b' } },

  // ---------- animated ----------
  { id: 'anim_laugh', caption: 'هههههه', emoji: ['🤣'], animated: true,
    frames: [{ smile: 1.1, aaa: 30 }, { smile: 1.3, aaa: 80, blink: -10 }, { smile: 1.2, aaa: 50, rotate_roll: 6 }, { smile: 1.3, aaa: 90, blink: -14, rotate_roll: -6 }],
    demo: { anim: 'shake', emoji: '🤣' } },
  { id: 'anim_wink', caption: 'فاهمني؟', emoji: ['😉'], animated: true,
    frames: [{ smile: 0.6 }, { wink: 12, smile: 0.7 }, { wink: 25, smile: 0.9 }, { wink: 12, smile: 0.7 }],
    demo: { anim: 'tilt', emoji: '😉' } },
  { id: 'anim_no', caption: 'لأ لأ', emoji: ['🙅'], animated: true,
    frames: [{ rotate_yaw: -18, smile: -0.2 }, { rotate_yaw: 0, smile: -0.2 }, { rotate_yaw: 18, smile: -0.2 }, { rotate_yaw: 0, smile: -0.2 }],
    demo: { anim: 'shake', emoji: '🙅' } },
  { id: 'anim_yes', caption: 'ماشي', emoji: ['👍'], animated: true,
    frames: [{ rotate_pitch: -12, smile: 0.8 }, { rotate_pitch: 0, smile: 0.8 }, { rotate_pitch: 14, smile: 0.8 }, { rotate_pitch: 0, smile: 0.8 }],
    demo: { anim: 'bounce', emoji: '👍' } },
  { id: 'anim_shock', caption: 'ايه ده!', emoji: ['😱'], animated: true,
    frames: [{}, { aaa: 60, eyebrow: 8 }, { aaa: 120, eyebrow: 15, blink: 5 }, { aaa: 120, eyebrow: 15, blink: 5 }],
    demo: { anim: 'zoom', emoji: '😱' } },
  { id: 'anim_talk', caption: 'بقولك ايه', emoji: ['🗣️'], animated: true,
    frames: [{ aaa: 10 }, { aaa: 60 }, { eee: 12 }, { woo: 12 }],
    demo: { anim: 'bounce', emoji: '🗣️' } },
];

module.exports = { EXPRESSIONS };
