// ملف مُولّد آلياً — عدّل assets/events/*.json ثم شغّل: node tools/events-defaults.mjs
// نسخة مدمجة داخل اللعبة تعمل حتى بلا شبكة أو داخل APK.
export const DEFAULT_INDEX = {
  "schema": 1,
  "version": "2026.12.11.1",
  "updated_utc": "2026-12-11T00:00:00Z",
  "note": "أضف حدثاً جديداً هنا: انسخ ملف الإعداد إلى assets/events ثم أضف سطراً في events. اللعبة تجلب الفهرس تلقائياً عند التشغيل وتُظهر أيقونة دائرية جديدة بلا تحديث التطبيق.",
  "events": [
    {
      "file": "weekly.json",
      "enabled": true
    },
    {
      "file": "monthly.json",
      "enabled": true
    }
  ]
};
export const DEFAULT_EVENTS = [
  {
    "event_id_prefix": "weekly_frost",
    "type": "weekly",
    "time_mode": "recurring_utc",
    "schedule": {
      "cycle": "weekly",
      "anchor_utc": "2026-01-05T00:00:00Z",
      "duration_days": 7
    },
    "title_ar": "سباق الصقيع الأسبوعي",
    "title_en": "WEEKLY CLAN EVENT",
    "tagline_ar": "٧ أيام · صندوق تحالف مشترك",
    "tagline_en": "7 days · shared clan chests",
    "icon": "events/weekly_icon.webp",
    "banner": "events/weekly.webp",
    "accent": "#38BDF8",
    "target_metric": "event_points",
    "joining_required": true,
    "points": {
      "win": 40,
      "per_star": 12,
      "per_move": 1,
      "token": 25
    },
    "milestones": [
      {
        "tier": 1,
        "clan_target": 500,
        "min_personal_points": 50,
        "rewards": {
          "coins": 300,
          "gems": 2
        }
      },
      {
        "tier": 2,
        "clan_target": 1200,
        "min_personal_points": 120,
        "rewards": {
          "coins": 600,
          "gems": 3,
          "boosters": {
            "hammer": 1
          }
        }
      },
      {
        "tier": 3,
        "clan_target": 2500,
        "min_personal_points": 250,
        "rewards": {
          "coins": 1000,
          "gems": 5,
          "boosters": {
            "arrow": 1
          },
          "helpers": {
            "rocket": 1
          }
        }
      },
      {
        "tier": 4,
        "clan_target": 4500,
        "min_personal_points": 450,
        "rewards": {
          "coins": 1600,
          "gems": 8,
          "avatar_frame": "frost_crystal"
        }
      },
      {
        "tier": 5,
        "clan_target": 7500,
        "min_personal_points": 700,
        "rewards": {
          "coins": 2500,
          "gems": 12,
          "boosters": {
            "cannon": 1
          },
          "avatar_frame": "sapphire_storm"
        }
      }
    ],
    "rules_ar": [
      "كل لاعب في التحالف يجمع نقاطاً بالفوز وفتح القطع؛ النقاط تتراكم في صندوق مشترك واحد.",
      "كل صندوق له شرط شخصي: لا يمكنك فتحه قبل أن تساهم بالنقاط المطلوبة (حماية من التطفل).",
      "إذا غيّرت تحالفك داخل الحدث، تُفتح فقط الصناديق التي يصلها التحالف الجديد بعد انضمامك.",
      "الحدث يتجدد تلقائياً كل يوم اثنين 00:00 بتوقيت UTC وتُصفَّر النقاط لبداية أسبوع جديد."
    ],
    "rules_en": [
      "Every clan member earns points by winning levels and clearing pieces. Points fill one shared clan pool.",
      "Each chest has a personal minimum contribution, so inactive members cannot claim rewards.",
      "Switching clans mid-event only unlocks milestones reached after you joined the new clan.",
      "The event rolls over every Monday 00:00 UTC and all points reset for the new cycle."
    ],
    "__file": "weekly.json"
  },
  {
    "event_id_prefix": "monthly_winter",
    "type": "monthly",
    "time_mode": "recurring_utc",
    "schedule": {
      "cycle": "monthly",
      "anchor_utc": "2026-01-01T00:00:00Z",
      "duration_days": 30
    },
    "title_ar": "مهرجان الملك الشتوي",
    "title_en": "MONTHLY CLAN EVENT",
    "tagline_ar": "٣٠ يوماً · مسار التحالف وتذكرة الحدث",
    "tagline_en": "30 days · clan milestone track & event pass",
    "icon": "events/monthly_icon.webp",
    "banner": "events/monthly.webp",
    "accent": "#C084FC",
    "target_metric": "event_points",
    "joining_required": true,
    "points": {
      "win": 40,
      "per_star": 12,
      "per_move": 1,
      "token": 25
    },
    "milestones": [
      {
        "tier": 1,
        "clan_target": 1200,
        "min_personal_points": 120,
        "rewards": {
          "coins": 500,
          "gems": 5
        }
      },
      {
        "tier": 2,
        "clan_target": 3000,
        "min_personal_points": 300,
        "rewards": {
          "coins": 900,
          "gems": 8,
          "helpers": {
            "propeller": 1
          }
        }
      },
      {
        "tier": 3,
        "clan_target": 6000,
        "min_personal_points": 600,
        "rewards": {
          "coins": 1400,
          "gems": 12,
          "boosters": {
            "hammer": 2
          }
        }
      },
      {
        "tier": 4,
        "clan_target": 12000,
        "min_personal_points": 1000,
        "rewards": {
          "coins": 2200,
          "gems": 18,
          "avatar_frame": "frost_crystal"
        }
      },
      {
        "tier": 5,
        "clan_target": 20000,
        "min_personal_points": 1600,
        "rewards": {
          "coins": 3200,
          "gems": 25,
          "helpers": {
            "light": 1
          }
        }
      },
      {
        "tier": 6,
        "clan_target": 30000,
        "min_personal_points": 2200,
        "rewards": {
          "coins": 4500,
          "gems": 35,
          "avatar_frame": "amethyst"
        }
      },
      {
        "tier": 7,
        "clan_target": 45000,
        "min_personal_points": 3000,
        "rewards": {
          "coins": 6000,
          "gems": 50,
          "boosters": {
            "cannon": 2
          }
        }
      },
      {
        "tier": 8,
        "clan_target": 65000,
        "min_personal_points": 4200,
        "rewards": {
          "coins": 9000,
          "gems": 80,
          "avatar_frame": "dragon_ember"
        }
      }
    ],
    "pass": [
      {
        "points": 500,
        "rewards": {
          "coins": 400,
          "gems": 4
        }
      },
      {
        "points": 2000,
        "rewards": {
          "coins": 900,
          "gems": 10,
          "helpers": {
            "rocket": 1
          }
        }
      },
      {
        "points": 6000,
        "rewards": {
          "coins": 2000,
          "gems": 20,
          "avatar_frame": "royal_amethyst"
        }
      }
    ],
    "leaderboard_rewards": [
      {
        "rank": 1,
        "rewards": {
          "gems": 500,
          "avatar_frame": "celestial_wings"
        }
      },
      {
        "rank": 2,
        "rewards": {
          "gems": 300
        }
      },
      {
        "rank": 3,
        "rewards": {
          "gems": 150
        }
      }
    ],
    "rules_ar": [
      "مهرجان موسمي يمتد ٣٠ يوماً: كل نقاط تحالفك تتجمع في مسار من ٨ صناديق كبرى.",
      "بالإضافة إلى صناديق التحالف، لديك تذكرة حدث شخصية تُفتح عند ٥٠٠ و٢٠٠٠ و٦٠٠٠ نقطة.",
      "جوائز نهاية الحدث تُمنح لأفضل ثلاثة تحالفات في لوحة الصدارة.",
      "يبدأ الحدث أول كل شهر 00:00 UTC؛ النقاط تُصفَّر تلقائياً مع كل دورة جديدة."
    ],
    "rules_en": [
      "A 30-day seasonal festival: your clan's points fill an 8-chest milestone track.",
      "On top of clan chests you have a personal event pass at 500, 2,000 and 6,000 points.",
      "End-of-event rewards go to the top three clans on the leaderboard.",
      "A new cycle starts on the 1st of every month at 00:00 UTC and points reset automatically."
    ],
    "__file": "monthly.json"
  }
];
