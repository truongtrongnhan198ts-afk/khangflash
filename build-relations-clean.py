#!/usr/bin/env python3
"""
High-precision, zero-garbage IELTS synonyms & antonyms builder for KhangFlash.
Strictly uses:
  - Tier 1A: 2,147 audited verified entries from relations-data.json (kept verbatim, never polluted)
  - Tier 1B: 120 hand-curated Tier 1 IELTS entries from static-data/relations-batches/tier1-base.jsonl
  - Tier 2:  Strictly monosemous, curated Band 7.5-8.5 academic verb & adjective head-word
             substitutions with irregular morphology, particle/clause guards, and zero blind WordNet.
Any card outside these verified/curated tiers is cleanly left empty (never fabricated).
"""
import json
import os
import re
from pathlib import Path
from collections import Counter

ROOT = Path(os.getcwd())
DETAILS_DIR = ROOT / "static-data" / "dictionary-details"
REL_DATA_PATH = ROOT / "relations-data.json"
TIER1_PATH = ROOT / "static-data" / "relations-batches" / "tier1-base.jsonl"
TIER2_MANUAL_PATH = ROOT / "static-data" / "relations-batches" / "tier2-manual.jsonl"
OUT_DIR = ROOT / "flashcard-relations"
AUDIT_PATH = ROOT / "static-data" / "relations-audit.json"

SHARDS = 32
MAX_SYN = 4
MAX_ANT = 4

# Particles & clause subordinators that indicate phrasal verbs or complement clauses -> DO NOT substitute
PHRASAL_PARTICLES = {
    "up", "down", "out", "off", "in", "on", "away", "back", "over", "through",
    "into", "onto", "around", "about", "along", "apart", "aside", "forth",
    "whether", "that", "if", "how", "what", "why", "where", "when", "who",
}

# Strictly monosemous academic verbs (base form -> (4 synonyms, 4 antonyms))
STRICT_VERBS = {
    "alleviate": (["ease", "mitigate", "relieve", "lessen"], ["aggravate", "exacerbate", "worsen", "intensify"]),
    "mitigate": (["alleviate", "ease", "lessen", "reduce"], ["exacerbate", "aggravate", "intensify", "worsen"]),
    "exacerbate": (["worsen", "aggravate", "intensify", "compound"], ["alleviate", "mitigate", "ease", "relieve"]),
    "aggravate": (["worsen", "exacerbate", "intensify", "compound"], ["alleviate", "mitigate", "ease", "relieve"]),
    "bolster": (["strengthen", "reinforce", "boost", "fortify"], ["weaken", "undermine", "erode", "diminish"]),
    "strengthen": (["reinforce", "bolster", "fortify", "consolidate"], ["weaken", "undermine", "erode", "diminish"]),
    "undermine": (["weaken", "erode", "compromise", "impair"], ["strengthen", "bolster", "reinforce", "uphold"]),
    "erode": (["undermine", "weaken", "diminish", "impair"], ["strengthen", "bolster", "reinforce", "restore"]),
    "foster": (["promote", "encourage", "nurture", "cultivate"], ["hinder", "stifle", "discourage", "impede"]),
    "cultivate": (["foster", "nurture", "develop", "promote"], ["neglect", "stifle", "undermine", "erode"]),
    "nurture": (["foster", "cultivate", "support", "develop"], ["neglect", "abandon", "harm", "undermine"]),
    "curb": (["restrain", "limit", "restrict", "contain"], ["encourage", "fuel", "expand", "accelerate"]),
    "curtail": (["reduce", "restrict", "limit", "trim"], ["expand", "extend", "increase", "lengthen"]),
    "restrict": (["limit", "constrain", "curb", "confine"], ["permit", "allow", "expand", "liberalize"]),
    "safeguard": (["protect", "shield", "defend", "preserve"], ["endanger", "jeopardize", "expose", "compromise"]),
    "preserve": (["protect", "safeguard", "conserve", "maintain"], ["destroy", "degrade", "erode", "abandon"]),
    "accelerate": (["hasten", "expedite", "fast-track", "quicken"], ["decelerate", "delay", "impede", "slow"]),
    "fast-track": (["expedite", "accelerate", "hasten", "prioritize"], ["delay", "stall", "postpone", "slow"]),
    "streamline": (["simplify", "optimize", "rationalize", "modernize"], ["complicate", "encumber", "impede", "overcomplicate"]),
    "dismantle": (["abolish", "disassemble", "demolish", "terminate"], ["build", "establish", "construct", "reinforce"]),
    "stimulate": (["spur", "boost", "encourage", "energize"], ["dampen", "stifle", "depress", "curb"]),
    "stifle": (["suppress", "curb", "inhibit", "restrain"], ["foster", "encourage", "stimulate", "unleash"]),
    "stymie": (["impede", "hinder", "obstruct", "thwart"], ["facilitate", "aid", "advance", "enable"]),
    "hinder": (["impede", "obstruct", "hamper", "inhibit"], ["facilitate", "assist", "promote", "accelerate"]),
    "impede": (["hinder", "obstruct", "hamper", "delay"], ["facilitate", "expedite", "advance", "enable"]),
    "facilitate": (["enable", "assist", "streamline", "ease"], ["hinder", "impede", "obstruct", "complicate"]),
    "deter": (["discourage", "dissuade", "prevent", "inhibit"], ["encourage", "incentivize", "attract", "embolden"]),
    "shun": (["avoid", "boycott", "reject", "eschew"], ["embrace", "welcome", "pursue", "favor"]),
    "diversify": (["broaden", "expand", "vary", "widen"], ["narrow", "concentrate", "homogenize", "standardize"]),
    "prioritize": (["emphasize", "highlight", "privilege", "foreground"], ["neglect", "deprioritize", "sideline", "overlook"]),
    "spearhead": (["lead", "pioneer", "champion", "head"], ["follow", "trail", "oppose", "impede"]),
    "tighten": (["toughen", "stiffen", "strengthen", "harden"], ["loosen", "relax", "ease", "weaken"]),
    "verify": (["confirm", "validate", "authenticate", "corroborate"], ["disprove", "refute", "falsify", "contest"]),
    "implement": (["execute", "enact", "apply", "introduce"], ["abandon", "shelve", "halt", "repeal"]),
    "reclaim": (["recover", "regain", "retrieve", "recapture"], ["forfeit", "surrender", "abandon", "lose"]),
    "restore": (["revive", "rebuild", "reinstate", "rehabilitate"], ["destroy", "damage", "dismantle", "degrade"]),
    "sustain": (["maintain", "uphold", "prolong", "support"], ["undermine", "halt", "exhaust", "discontinue"]),
    "enforce": (["impose", "implement", "uphold", "apply"], ["relax", "waive", "neglect", "repeal"]),
    "impose": (["enforce", "levy", "introduce", "mandate"], ["lift", "remove", "waive", "abolish"]),
    "enhance": (["improve", "elevate", "upgrade", "enrich"], ["diminish", "degrade", "impair", "weaken"]),
    "boost": (["enhance", "strengthen", "increase", "elevate"], ["reduce", "weaken", "depress", "undermine"]),
    "elevate": (["raise", "lift", "enhance", "boost"], ["lower", "depress", "reduce", "downgrade"]),
    "expand": (["broaden", "extend", "enlarge", "widen"], ["shrink", "contract", "curtail", "narrow"]),
    "reduce": (["decrease", "lower", "trim", "curb"], ["increase", "raise", "expand", "amplify"]),
    "trigger": (["spark", "provoke", "precipitate", "prompt"], ["prevent", "avert", "halt", "suppress"]),
    "counteract": (["offset", "neutralize", "mitigate", "counter"], ["aggravate", "amplify", "intensify", "worsen"]),
    "reconcile": (["harmonize", "balance", "align", "bridge"], ["polarize", "alienate", "divide", "undermine"]),
    "disrupt": (["disturb", "upset", "interrupt", "destabilize"], ["stabilize", "maintain", "preserve", "streamline"]),
    "paralyze": (["cripple", "immobilize", "halt", "stall"], ["revitalize", "energize", "mobilize", "unblock"]),
    "shutter": (["close", "shut down", "close down", "suspend"], ["open", "launch", "expand", "reopen"]),
    "underwrite": (["finance", "fund", "back", "sponsor"], ["defund", "block", "reject", "starve"]),
    "breach": (["violate", "infringe", "break", "contravene"], ["uphold", "observe", "honor", "respect"]),
    "suspend": (["halt", "pause", "freeze", "defer"], ["resume", "continue", "restart", "maintain"]),
    "tackle": (["address", "confront", "combat", "resolve"], ["ignore", "avoid", "neglect", "sidestep"]),
    "combat": (["fight", "counter", "tackle", "curb"], ["encourage", "fuel", "enable", "tolerate"]),
    "attract": (["draw", "lure", "entice", "magnetize"], ["repel", "deter", "alienate", "discourage"]),
    "accumulate": (["amass", "gather", "collect", "accrue"], ["deplete", "squander", "lose", "exhaust"]),
    "deepen": (["intensify", "expand", "strengthen", "broaden"], ["weaken", "dilute", "curtail", "lessen"]),
    "maintain": (["preserve", "sustain", "uphold", "retain"], ["abandon", "neglect", "discontinue", "erode"]),
    "retain": (["keep", "preserve", "maintain", "hold"], ["lose", "forfeit", "shed", "relinquish"]),
    "protect": (["safeguard", "shield", "defend", "conserve"], ["endanger", "harm", "expose", "jeopardize"]),
    "promote": (["encourage", "advance", "foster", "champion"], ["discourage", "hinder", "suppress", "impede"]),
    "encourage": (["foster", "promote", "stimulate", "incentivize"], ["discourage", "deter", "inhibit", "suppress"]),
    "improve": (["enhance", "upgrade", "refine", "ameliorate"], ["worsen", "degrade", "deteriorate", "impair"]),
    "increase": (["raise", "boost", "expand", "elevate"], ["decrease", "reduce", "lower", "curb"]),
    "decrease": (["reduce", "lower", "diminish", "trim"], ["increase", "raise", "boost", "expand"]),
    "deploy": (["implement", "utilize", "mobilize", "activate"], ["withdraw", "recall", "halt", "shelve"]),
    "avoid": (["evade", "prevent", "sidestep", "shun"], ["confront", "embrace", "invite", "pursue"]),
    "establish": (["create", "institute", "found", "launch"], ["abolish", "dismantle", "dissolve", "terminate"]),
    "adopt": (["embrace", "implement", "introduce", "enact"], ["reject", "abandon", "discard", "repeal"]),
    "revamp": (["overhaul", "modernize", "redesign", "renovate"], ["neglect", "preserve", "stagnate", "abandon"]),
    "overhaul": (["revamp", "restructure", "modernize", "reform"], ["neglect", "preserve", "retain", "stagnate"]),
    "stabilize": (["steady", "anchor", "balance", "consolidate"], ["destabilize", "disrupt", "unsettle", "weaken"]),
    "destabilize": (["unsettle", "disrupt", "undermine", "weaken"], ["stabilize", "steady", "strengthen", "consolidate"]),
    "eliminate": (["eradicate", "remove", "abolish", "end"], ["introduce", "preserve", "retain", "maintain"]),
    "eradicate": (["eliminate", "abolish", "remove", "extinguish"], ["spread", "foster", "perpetuate", "preserve"]),
    "intensify": (["escalate", "heighten", "deepen", "amplify"], ["ease", "diminish", "weaken", "lessen"]),
    "escalate": (["intensify", "heighten", "amplify", "accelerate"], ["de-escalate", "ease", "curb", "reduce"]),
    "diminish": (["reduce", "lessen", "weaken", "erode"], ["increase", "amplify", "strengthen", "enhance"]),
    "amplify": (["magnify", "intensify", "boost", "heighten"], ["diminish", "dampen", "reduce", "mute"]),
    "consolidate": (["strengthen", "unify", "merge", "reinforce"], ["fragment", "divide", "weaken", "split"]),
    "incentivize": (["encourage", "motivate", "reward", "stimulate"], ["discourage", "deter", "penalize", "disincentivize"]),
    "subsidize": (["fund", "finance", "underwrite", "bankroll"], ["tax", "defund", "penalize", "starve"]),
    "revitalize": (["rejuvenate", "revive", "reinvigorate", "restore"], ["stifle", "degrade", "weaken", "depress"]),
    "jeopardize": (["endanger", "threaten", "compromise", "imperil"], ["safeguard", "protect", "secure", "preserve"]),
    "endanger": (["jeopardize", "threaten", "imperil", "compromise"], ["protect", "safeguard", "shield", "preserve"]),
    "prohibit": (["ban", "forbid", "outlaw", "bar"], ["permit", "allow", "authorize", "legalize"]),
    "forbid": (["prohibit", "ban", "outlaw", "bar"], ["permit", "allow", "authorize", "sanction"]),
    "abolish": (["eliminate", "repeal", "scrap", "dismantle"], ["establish", "enact", "institute", "preserve"]),
    "repeal": (["revoke", "abolish", "overturn", "rescind"], ["enact", "pass", "uphold", "enforce"]),
    "allocate": (["distribute", "assign", "allot", "apportion"], ["withhold", "hoard", "retain", "deny"]),
    "modernize": (["upgrade", "update", "overhaul", "revamp"], ["neglect", "preserve", "stagnate", "regress"]),
    "optimize": (["streamline", "maximize", "refine", "improve"], ["impair", "degrade", "underutilize", "hamper"]),
    "regulate": (["oversee", "control", "govern", "supervise"], ["deregulate", "liberalize", "neglect", "relax"]),
    "marginalize": (["sideline", "exclude", "ostracize", "disenfranchise"], ["include", "empower", "integrate", "elevate"]),
    "empower": (["enable", "strengthen", "equip", "authorize"], ["disempower", "marginalize", "weaken", "restrict"]),
    "perpetuate": (["prolong", "sustain", "entrench", "reinforce"], ["end", "halt", "eradicate", "terminate"]),
    "rectify": (["correct", "remedy", "resolve", "amend"], ["worsen", "aggravate", "neglect", "compound"]),
    "overcome": (["surmount", "conquer", "resolve", "defeat"], ["yield to", "succumb to", "surrender to", "abandon"]),
    "withstand": (["endure", "resist", "weather", "survive"], ["succumb to", "yield to", "collapse under", "surrender to"]),
    "deplete": (["exhaust", "drain", "erode", "consume"], ["replenish", "restore", "accumulate", "conserve"]),
    "replenish": (["restore", "refill", "renew", "restock"], ["deplete", "exhaust", "drain", "empty"]),
    "conserve": (["preserve", "protect", "safeguard", "save"], ["waste", "squander", "deplete", "exhaust"]),
    "squander": (["waste", "misuse", "exhaust", "dissipate"], ["conserve", "save", "preserve", "husband"]),
    "secure": (["obtain", "ensure", "safeguard", "acquire"], ["lose", "jeopardize", "forfeit", "compromise"]),
    "navigate": (["manage", "handle", "negotiate", "traverse"], ["mishandle", "fumble", "evade", "avoid"]),
    "distinguish": (["differentiate", "discern", "separate", "tell apart"], ["confuse", "conflate", "blur", "equate"]),
    "challenge": (["question", "contest", "dispute", "confront"], ["accept", "endorse", "uphold", "validate"]),
    "separate": (["divide", "segregate", "detach", "split"], ["merge", "unite", "combine", "integrate"]),
    "extend": (["expand", "prolong", "broaden", "lengthen"], ["shorten", "curtail", "restrict", "terminate"]),
    "seek": (["pursue", "strive for", "aim for", "search for"], ["avoid", "shun", "abandon", "reject"]),
    "recognise": (["acknowledge", "identify", "accept", "appreciate"], ["ignore", "overlook", "deny", "disregard"]),
    "recognize": (["acknowledge", "identify", "accept", "appreciate"], ["ignore", "overlook", "deny", "disregard"]),
    "mandate": (["require", "enforce", "decree", "order"], ["waive", "repeal", "abolish", "exempt"]),
    "forge": (["build", "create", "establish", "form"], ["sever", "break", "dismantle", "destroy"]),
    "mobilize": (["rally", "marshal", "activate", "deploy"], ["demobilize", "disband", "halt", "paralyze"]),
    "assess": (["evaluate", "appraise", "examine", "gauge"], ["ignore", "overlook", "neglect", "disregard"]),
    "uphold": (["maintain", "defend", "support", "preserve"], ["violate", "undermine", "overturn", "breach"]),
    "expedite": (["accelerate", "hasten", "fast-track", "speed up"], ["delay", "impede", "stall", "hinder"]),
    "prevent": (["avert", "halt", "stop", "preclude"], ["cause", "trigger", "enable", "encourage"]),
    "spark": (["trigger", "ignite", "provoke", "prompt"], ["quell", "extinguish", "prevent", "suppress"]),
    "coordinate": (["orchestrate", "organize", "synchronize", "manage"], ["disrupt", "disorganize", "fragment", "bungle"]),
    "curate": (["select", "compile", "organize", "assemble"], ["scatter", "neglect", "jumble", "discard"]),
    "negotiate": (["broker", "arrange", "mediate", "settle"], ["deadlock", "disrupt", "reject", "break off"]),
    "outpace": (["outstrip", "surpass", "exceed", "overtake"], ["lag behind", "trail", "fall behind", "underperform"]),
    "embrace": (["adopt", "welcome", "accept", "champion"], ["reject", "shun", "resist", "spurn"]),
    "recalibrate": (["readjust", "realign", "fine-tune", "revise"], ["freeze", "leave unchanged", "neglect", "entrench"]),
    "absorb": (["assimilate", "accommodate", "take in", "cushion"], ["repel", "reject", "expel", "amplify"]),
    "strain": (["stretch", "overburden", "tax", "pressure"], ["relieve", "ease", "alleviate", "lighten"]),
    "identify": (["pinpoint", "detect", "spot", "recognize"], ["overlook", "miss", "ignore", "obscure"]),
    "conduct": (["carry out", "execute", "perform", "administer"], ["halt", "abandon", "suspend", "neglect"]),
    "precipitate": (["trigger", "hasten", "spark", "provoke"], ["prevent", "delay", "avert", "halt"]),
    "repurpose": (["redevelop", "convert", "adapt", "reuse"], ["abandon", "demolish", "discard", "leave idle"]),
    "relocate": (["move", "transfer", "shift", "resettle"], ["remain", "stay", "keep", "retain"]),
    "pursue": (["seek", "chase", "follow", "strive for"], ["abandon", "forsake", "shun", "give up"]),
    "garner": (["attract", "gather", "earn", "win"], ["lose", "forfeit", "alienate", "repel"]),
    "champion": (["advocate", "promote", "back", "endorse"], ["oppose", "reject", "undermine", "condemn"]),
    "execute": (["carry out", "implement", "deliver", "perform"], ["abandon", "abort", "neglect", "halt"]),
    "integrate": (["incorporate", "unify", "merge", "blend"], ["segregate", "separate", "isolate", "fragment"]),
    "monetize": (["commercialize", "capitalize on", "profit from", "turn into revenue"], ["subsidize", "give away", "decommercialize", "devalue"]),
    "earmark": (["allocate", "designate", "reserve", "set aside"], ["divert", "withhold", "reallocate", "defund"]),
    "fortify": (["strengthen", "reinforce", "bolster", "shore up"], ["weaken", "undermine", "erode", "expose"]),
    "harness": (["utilize", "leverage", "tap into", "channel"], ["waste", "squander", "neglect", "underuse"]),
    "clinch": (["secure", "seal", "lock in", "finalize"], ["lose", "forfeit", "botch", "miss"]),
    "cement": (["solidify", "consolidate", "strengthen", "reinforce"], ["weaken", "erode", "fracture", "undermine"]),
    "defy": (["resist", "flout", "challenge", "disregard"], ["obey", "comply with", "follow", "conform to"]),
    "monitor": (["track", "oversee", "supervise", "observe"], ["ignore", "neglect", "overlook", "disregard"]),
    "offset": (["counterbalance", "neutralize", "compensate for", "mitigate"], ["aggravate", "amplify", "compound", "worsen"]),
    "levy": (["impose", "charge", "assess", "collect"], ["waive", "lift", "abolish", "repeal"]),
    "codify": (["formalize", "standardize", "legislate", "systematize"], ["deregulate", "repeal", "abolish", "unravel"]),
    "defer": (["postpone", "delay", "put off", "suspend"], ["expedite", "accelerate", "advance", "fast-track"]),
    "incur": (["suffer", "sustain", "accumulate", "bring on"], ["avoid", "evade", "escape", "prevent"]),
    "shatter": (["destroy", "smash", "crush", "demolish"], ["preserve", "uphold", "rebuild", "reinforce"]),
    "undergo": (["experience", "endure", "go through", "face"], ["avoid", "bypass", "evade", "escape"]),
    "broaden": (["expand", "widen", "extend", "diversify"], ["narrow", "restrict", "limit", "curtail"]),
    "compromise": (["jeopardize", "undermine", "weaken", "endanger"], ["safeguard", "protect", "strengthen", "uphold"]),
    "ease": (["alleviate", "relieve", "soften", "mitigate"], ["intensify", "aggravate", "tighten", "worsen"]),
    "resolve": (["settle", "solve", "rectify", "address"], ["prolong", "worsen", "complicate", "aggravate"]),
    "orchestrate": (["coordinate", "organize", "mastermind", "direct"], ["disrupt", "disorganize", "botch", "fragment"]),
    "embed": (["integrate", "instill", "entrench", "implant"], ["remove", "extract", "uproot", "eliminate"]),
    "surpass": (["exceed", "outstrip", "eclipse", "outperform"], ["fall short of", "trail", "lag behind", "underperform"]),
    "eclipse": (["overshadow", "surpass", "outshine", "outstrip"], ["trail", "lag behind", "fall behind", "pale beside"]),
    "transcend": (["surpass", "go beyond", "rise above", "exceed"], ["fall short of", "remain bound by", "conform to", "trail"]),
    "remove": (["eliminate", "abolish", "strip away", "clear"], ["introduce", "impose", "retain", "add"]),
    "disclose": (["reveal", "divulge", "expose", "make public"], ["conceal", "hide", "withhold", "suppress"]),
    "catalyze": (["spark", "accelerate", "trigger", "spur"], ["stifle", "inhibit", "halt", "dampen"]),
    "institutionalize": (["formalize", "entrench", "establish", "embed"], ["dismantle", "abolish", "phase out", "repeal"]),
    "narrow": (["reduce", "shrink", "curb", "close"], ["widen", "broaden", "expand", "deepen"]),
    "scrutinize": (["examine", "inspect", "audit", "investigate"], ["overlook", "ignore", "gloss over", "neglect"]),
    "audit": (["inspect", "examine", "review", "verify"], ["neglect", "overlook", "rubber-stamp", "ignore"]),
    "obtain": (["acquire", "secure", "gain", "procure"], ["lose", "forfeit", "surrender", "relinquish"]),
    "confront": (["tackle", "face", "address", "challenge"], ["evade", "avoid", "ignore", "sidestep"]),
    "calibrate": (["adjust", "fine-tune", "tailor", "align"], ["misalign", "distort", "neglect", "leave unadjusted"]),
    "shield": (["protect", "safeguard", "shelter", "insulate"], ["expose", "endanger", "jeopardize", "leave vulnerable"]),
    "reassess": (["re-evaluate", "reconsider", "review", "re-examine"], ["ignore", "uphold blindly", "neglect", "rubber-stamp"]),
    "align": (["harmonize", "synchronize", "coordinate", "match"], ["misalign", "diverge", "contradict", "clash"]),
    "balance": (["reconcile", "harmonize", "stabilize", "offset"], ["destabilize", "unbalance", "skew", "disrupt"]),
    "sever": (["cut", "break", "terminate", "end"], ["forge", "establish", "maintain", "strengthen"]),
    "achieve": (["attain", "accomplish", "realize", "reach"], ["fail to reach", "miss", "forfeit", "fall short of"]),
    "cushion": (["soften", "buffer", "absorb", "mitigate"], ["worsen", "amplify", "intensify", "aggravate"]),
    "slash": (["cut sharply", "reduce drastically", "trim", "curtail"], ["hike", "increase sharply", "raise", "expand"]),
    "cap": (["limit", "curb", "restrict", "place a ceiling on"], ["uncap", "remove limits on", "expand", "lift"]),
    "endure": (["withstand", "weather", "survive", "bear"], ["succumb to", "yield to", "collapse under", "avoid"]),
    "revive": (["rejuvenate", "restore", "revitalize", "rekindle"], ["abandon", "stifle", "halt", "extinguish"]),
    "revise": (["amend", "update", "modify", "rework"], ["preserve unchanged", "freeze", "keep intact", "retain"]),
    "harmonize": (["align", "standardize", "reconcile", "coordinate"], ["fragment", "diverge", "clash", "polarize"]),
    "dampen": (["curb", "cool", "restrain", "subdue"], ["fuel", "stimulate", "boost", "stoke"]),
    "replace": (["substitute", "supplant", "displace", "succeed"], ["retain", "keep", "preserve", "maintain"]),
    "blend": (["combine", "merge", "fuse", "integrate"], ["separate", "divide", "segregate", "isolate"]),
    "accommodate": (["adapt to", "meet", "cater to", "absorb"], ["reject", "exclude", "turn away", "ignore"]),
    "document": (["record", "chronicle", "log", "catalog"], ["omit", "ignore", "conceal", "erase"]),
    "chronicle": (["record", "document", "trace", "recount"], ["omit", "forget", "ignore", "erase"]),
    "circumvent": (["bypass", "evade", "sidestep", "skirt"], ["comply with", "obey", "follow", "adhere to"]),
    "acknowledge": (["recognize", "admit", "accept", "concede"], ["deny", "ignore", "dismiss", "reject"]),
    "attain": (["achieve", "reach", "accomplish", "realize"], ["miss", "forfeit", "lose", "fall short of"]),
    "evade": (["avoid", "elude", "dodge", "sidestep"], ["confront", "face", "comply with", "meet"]),
    "inflict": (["impose", "cause", "deal", "wreak"], ["prevent", "spare", "alleviate", "relieve"]),
    "liquidate": (["sell off", "divest", "cash out", "offload"], ["acquire", "accumulate", "hold", "retain"]),
    "rehabilitate": (["restore", "revive", "rebuild", "reform"], ["neglect", "abandon", "degrade", "ruin"]),
    "upgrade": (["modernize", "enhance", "improve", "overhaul"], ["downgrade", "degrade", "neglect", "weaken"]),
    "waive": (["exempt", "drop", "forgo", "lift"], ["enforce", "impose", "mandate", "require"]),
    "ascend": (["climb", "rise", "advance", "scale"], ["descend", "drop", "fall", "decline"]),
    "exploit": (["capitalize on", "leverage", "utilize", "take advantage of"], ["neglect", "waste", "squander", "protect"]),
    "widen": (["broaden", "expand", "enlarge", "deepen"], ["narrow", "shrink", "close", "curtail"]),
    "advance": (["promote", "further", "accelerate", "propel"], ["hinder", "impede", "halt", "reverse"]),
    "limit": (["restrict", "cap", "curb", "constrain"], ["expand", "broaden", "maximize", "increase"]),
    "enact": (["pass", "legislate", "implement", "institute"], ["repeal", "abolish", "revoke", "overturn"]),
    "evoke": (["elicit", "arouse", "stir", "awaken"], ["suppress", "stifle", "dampen", "quell"]),
    "exceed": (["surpass", "outstrip", "top", "eclipse"], ["fall short of", "trail", "lag behind", "underperform"]),
    "intercept": (["seize", "block", "halt", "stop"], ["release", "allow through", "miss", "overlook"]),
    "outperform": (["surpass", "outstrip", "beat", "eclipse"], ["underperform", "trail", "lag behind", "fall behind"]),
    "raise": (["increase", "elevate", "lift", "boost"], ["lower", "reduce", "cut", "depress"]),
    "reinstate": (["restore", "reintroduce", "bring back", "re-establish"], ["abolish", "revoke", "suspend", "repeal"]),
    "gauge": (["measure", "assess", "evaluate", "estimate"], ["ignore", "overlook", "neglect", "guess blindly"]),
    "reshape": (["transform", "redefine", "restructure", "remake"], ["preserve unchanged", "freeze", "maintain", "entrench"]),
    "evaluate": (["assess", "appraise", "examine", "review"], ["ignore", "neglect", "overlook", "disregard"]),
    "inspect": (["examine", "scrutinize", "audit", "check"], ["overlook", "ignore", "neglect", "skip"]),
    "withdraw": (["pull out", "retract", "remove", "cancel"], ["introduce", "submit", "deploy", "commit"]),
    "divert": (["redirect", "reroute", "reallocate", "channel"], ["retain", "keep", "maintain", "concentrate"]),
    "pioneer": (["spearhead", "initiate", "trailblaze", "introduce"], ["follow", "imitate", "lag behind", "abandon"]),
    "reimagine": (["reinvent", "rethink", "redefine", "transform"], ["preserve unchanged", "cling to", "maintain", "stagnate"]),
    "resist": (["oppose", "withstand", "defy", "push back against"], ["yield to", "embrace", "accept", "succumb to"]),
    "disburse": (["distribute", "allocate", "release", "pay out"], ["withhold", "freeze", "retain", "collect"]),
    "master": (["perfect", "command", "conquer", "excel in"], ["struggle with", "fumble", "fail at", "neglect"]),
    "recover": (["regain", "reclaim", "retrieve", "recoup"], ["lose", "forfeit", "squander", "surrender"]),
    "showcase": (["highlight", "display", "present", "exhibit"], ["hide", "conceal", "downplay", "obscure"]),
    "repatriate": (["return", "bring back", "send home", "transfer back"], ["exile", "export", "retain abroad", "keep overseas"]),
    "solicit": (["seek", "request", "invite", "gather"], ["reject", "decline", "refuse", "turn down"]),
    "fabricate": (["falsify", "forge", "invent", "concoct"], ["verify", "authenticate", "confirm", "validate"]),
    "validate": (["verify", "confirm", "corroborate", "authenticate"], ["invalidate", "disprove", "refute", "reject"]),
    "exert": (["apply", "wield", "exercise", "bring to bear"], ["withhold", "relinquish", "relax", "ease"]),
    "convene": (["assemble", "summon", "gather", "hold"], ["adjourn", "disband", "cancel", "dissolve"]),
    "displace": (["uproot", "supplant", "replace", "crowd out"], ["settle", "retain", "preserve", "protect"]),
    "tailor": (["customize", "adapt", "personalize", "adjust"], ["standardize", "generalize", "homogenize", "leave generic"]),
    "unlock": (["unleash", "release", "tap into", "open up"], ["block", "restrict", "lock", "stifle"]),
    "halt": (["stop", "cease", "suspend", "curb"], ["resume", "continue", "accelerate", "initiate"]),
    "reverse": (["overturn", "undo", "invert", "roll back"], ["maintain", "uphold", "accelerate", "entrench"]),
    "ensure": (["guarantee", "secure", "safeguard", "assure"], ["jeopardize", "endanger", "undermine", "neglect"]),
    "bypass": (["circumvent", "sidestep", "skip", "evade"], ["follow", "comply with", "observe", "go through"]),
    "revoke": (["repeal", "cancel", "rescind", "withdraw"], ["grant", "issue", "renew", "uphold"]),
    "correct": (["rectify", "remedy", "fix", "amend"], ["worsen", "aggravate", "perpetuate", "ignore"]),
    "reinforce": (["strengthen", "bolster", "fortify", "buttress"], ["weaken", "undermine", "erode", "diminish"]),
    "inflate": (["exaggerate", "swell", "drive up", "boost"], ["deflate", "reduce", "understate", "depress"]),
    "obstruct": (["block", "impede", "hinder", "hamper"], ["facilitate", "assist", "clear", "enable"]),
    "provide": (["supply", "offer", "deliver", "furnish"], ["withhold", "deny", "withdraw", "cut"]),
    "offer": (["provide", "present", "extend", "supply"], ["withhold", "deny", "withdraw", "refuse"]),
    "deliver": (["provide", "supply", "fulfill", "produce"], ["withhold", "fail to deliver", "abandon", "neglect"]),
    "introduce": (["launch", "roll out", "initiate", "implement"], ["withdraw", "abolish", "phase out", "repeal"]),
    "publish": (["release", "issue", "disseminate", "circulate"], ["suppress", "withhold", "conceal", "retract"]),
    "prepare": (["equip", "ready", "train", "groom"], ["neglect", "leave unprepared", "undermine", "hinder"]),
    "manage": (["handle", "oversee", "administer", "direct"], ["mismanage", "neglect", "bungle", "abandon"]),
    "measure": (["gauge", "assess", "quantify", "evaluate"], ["ignore", "overlook", "neglect", "disregard"]),
    "accept": (["embrace", "approve", "admit", "welcome"], ["reject", "refuse", "decline", "dismiss"]),
    "allow": (["permit", "enable", "authorize", "grant"], ["forbid", "prohibit", "ban", "block"]),
    "request": (["seek", "solicit", "ask for", "petition for"], ["refuse", "reject", "decline", "withdraw"]),
    "compare": (["contrast", "benchmark", "weigh", "juxtapose"], ["equate blindly", "conflate", "ignore differences in"]),
    "explain": (["clarify", "account for", "elucidate", "illustrate"], ["obscure", "confuse", "complicate", "muddy"]),
    "demonstrate": (["show", "illustrate", "prove", "exhibit"], ["conceal", "disprove", "hide", "obscure"]),
    "incorporate": (["integrate", "include", "embed", "assimilate"], ["exclude", "omit", "remove", "separate"]),
    "question": (["challenge", "doubt", "query", "scrutinize"], ["accept", "trust", "endorse", "affirm"]),
    "overwhelm": (["swamp", "inundate", "overload", "overpower"], ["relieve", "underwhelm", "ease", "spare"]),
    "ignite": (["spark", "trigger", "kindle", "provoke"], ["extinguish", "quell", "dampen", "stifle"]),
    "erect": (["construct", "build", "establish", "put up"], ["demolish", "dismantle", "tear down", "remove"]),
    "penetrate": (["enter", "break into", "infiltrate", "access"], ["withdraw from", "exit", "abandon", "retreat from"]),
    "trim": (["cut", "pare", "reduce", "curtail"], ["expand", "inflate", "increase", "pad"]),
    "administer": (["manage", "oversee", "run", "supervise"], ["mismanage", "neglect", "abandon", "deregulate"]),
    "detect": (["identify", "spot", "uncover", "discover"], ["miss", "overlook", "ignore", "fail to notice"]),
    "divest": (["sell off", "offload", "liquidate", "withdraw from"], ["invest in", "acquire", "accumulate", "retain"]),
    "forfeit": (["lose", "surrender", "relinquish", "give up"], ["retain", "keep", "claim", "win"]),
    "relinquish": (["surrender", "give up", "forfeit", "cede"], ["retain", "keep", "hold onto", "claim"]),
    "galvanize": (["energize", "mobilize", "spur", "rally"], ["demoralize", "stifle", "paralyze", "dampen"]),
    "instill": (["inculcate", "implant", "embed", "foster"], ["erode", "uproot", "undermine", "extinguish"]),
    "avert": (["prevent", "avoid", "ward off", "forestall"], ["trigger", "cause", "provoke", "precipitate"]),
    "contest": (["challenge", "dispute", "oppose", "question"], ["accept", "concede", "endorse", "uphold"]),
    "grant": (["award", "confer", "bestow", "approve"], ["deny", "withhold", "revoke", "refuse"]),
    "earn": (["gain", "win", "garner", "merit"], ["lose", "forfeit", "squander", "miss"]),
    "respect": (["honor", "uphold", "esteem", "observe"], ["disrespect", "violate", "flout", "disregard"]),
    "suffer": (["endure", "experience", "undergo", "incur"], ["escape", "avoid", "thrive", "prosper"]),
    "choose": (["select", "opt for", "pick", "favor"], ["reject", "decline", "shun", "discard"]),
    "contain": (["curb", "restrain", "control", "limit"], ["unleash", "spread", "escalate", "amplify"]),
    "reserve": (["set aside", "earmark", "allocate", "retain"], ["release", "spend", "divert", "forfeit"]),
    "stem": (["curb", "halt", "check", "contain"], ["fuel", "accelerate", "worsen", "exacerbate"]),
    "gain": (["acquire", "obtain", "secure", "win"], ["lose", "forfeit", "shed", "surrender"]),
    "plan": (["design", "map out", "devise", "orchestrate"], ["improvise", "neglect", "abandon", "bungle"]),
    "address": (["tackle", "confront", "resolve", "handle"], ["ignore", "neglect", "overlook", "evade"]),
    "submit": (["file", "present", "lodge", "tender"], ["withdraw", "retract", "withhold", "cancel"]),
    "operate": (["run", "manage", "conduct", "administer"], ["halt", "shut down", "suspend", "abandon"]),
    "observe": (["monitor", "watch", "note", "uphold"], ["ignore", "overlook", "violate", "disregard"]),
    "schedule": (["plan", "arrange", "slate", "timetable"], ["cancel", "postpone", "scrap", "defer"]),
    "reach": (["attain", "achieve", "hit", "arrive at"], ["miss", "fall short of", "fail to reach", "depart from"]),
    "adapt": (["adjust", "modify", "tailor", "reshape"], ["freeze", "resist change", "stagnate", "leave unchanged"]),
    "convert": (["transform", "repurpose", "turn", "switch"], ["preserve unchanged", "retain", "keep", "revert"]),
    "benchmark": (["measure", "gauge", "evaluate", "standardize"], ["guess blindly", "ignore standards", "neglect"]),
    "compound": (["aggravate", "exacerbate", "worsen", "intensify"], ["alleviate", "ease", "mitigate", "lessen"]),
    "track": (["monitor", "trace", "follow", "record"], ["lose track of", "ignore", "overlook", "neglect"]),
    "build": (["construct", "develop", "establish", "cultivate"], ["dismantle", "destroy", "erode", "demolish"]),
    "expose": (["reveal", "uncover", "unmask", "lay bare"], ["conceal", "shield", "hide", "protect"]),
    "test": (["trial", "pilot", "assess", "evaluate"], ["skip testing", "assume blindly", "neglect"]),
    "report": (["disclose", "announce", "document", "publish"], ["conceal", "withhold", "suppress", "cover up"]),
    "arrange": (["organize", "coordinate", "schedule", "set up"], ["cancel", "disorganize", "disrupt", "scrap"]),
    "share": (["distribute", "pool", "exchange", "allocate"], ["hoard", "monopolize", "withhold", "keep secret"]),
    "weigh": (["assess", "evaluate", "consider", "balance"], ["ignore", "dismiss", "overlook", "disregard"]),
    "dismiss": (["reject", "brush off", "disregard", "discard"], ["accept", "consider", "endorse", "embrace"]),
    "blur": (["obscure", "muddy", "cloud", "erase"], ["sharpen", "clarify", "define", "distinguish"]),
    "infuse": (["imbue", "inject", "instill", "fill"], ["drain", "strip", "deplete", "remove"]),
    "hone": (["refine", "sharpen", "perfect", "polish"], ["dull", "blunt", "neglect", "weaken"]),
    "install": (["set up", "deploy", "fit", "mount"], ["uninstall", "remove", "dismantle", "strip out"]),
    "include": (["incorporate", "encompass", "comprise", "cover"], ["exclude", "omit", "leave out", "bar"]),
    "consult": (["confer with", "seek advice from", "engage", "poll"], ["ignore", "bypass", "disregard", "sideline"]),
    "redefine": (["reshape", "transform", "reframe", "overhaul"], ["preserve unchanged", "entrench", "freeze", "keep intact"]),
    "vet": (["screen", "scrutinize", "verify", "inspect"], ["approve blindly", "rubber-stamp", "overlook", "skip"]),
    "appoint": (["designate", "name", "nominate", "assign"], ["dismiss", "remove", "fire", "oust"]),
    "automate": (["mechanize", "computerize", "digitize", "streamline"], ["do manually", "hand-operate", "de-automate"]),
    "unveil": (["reveal", "launch", "introduce", "announce"], ["conceal", "hide", "withhold", "shelve"]),
    "prolong": (["extend", "lengthen", "protract", "sustain"], ["shorten", "curtail", "cut short", "terminate"]),
    "fuel": (["drive", "spur", "stoke", "accelerate"], ["dampen", "curb", "cool", "quell"]),
    "adjust": (["modify", "adapt", "calibrate", "tweak"], ["freeze", "fix rigidly", "leave unchanged"]),
    "rehearse": (["practice", "drill", "run through", "prepare"], ["improvise", "wing", "neglect"]),
    "release": (["publish", "issue", "unveil", "launch"], ["withhold", "suppress", "conceal", "retain"]),
    "leverage": (["harness", "utilize", "capitalize on", "tap into"], ["squander", "waste", "neglect", "underuse"]),
    "transfer": (["relocate", "shift", "move", "reassign"], ["retain", "keep", "hold", "freeze"]),
    "settle": (["resolve", "conclude", "finalize", "reconcile"], ["prolong", "escalate", "dispute", "unsettle"]),
    "flag": (["highlight", "identify", "mark", "signal"], ["overlook", "ignore", "miss", "conceal"]),
    "open": (["launch", "inaugurate", "unlock", "initiate"], ["close", "shut", "shutter", "seal"]),
    "accelerate": (["hasten", "expedite", "fast-track", "quicken"], ["decelerate", "delay", "impede", "slow"]),
}

# Strictly monosemous academic adjectives (used ONLY as leading modifier in Noun/Adj phrases)
STRICT_ADJS = {
    "unprecedented": (["unparalleled", "unmatched", "record-breaking", "historic"], ["ordinary", "familiar", "conventional", "routine"]),
    "protracted": (["prolonged", "lengthy", "extended", "drawn-out"], ["brief", "short-lived", "swift", "fleeting"]),
    "prolonged": (["extended", "protracted", "sustained", "lengthy"], ["brief", "short", "fleeting", "temporary"]),
    "sustained": (["continuous", "steady", "ongoing", "prolonged"], ["sporadic", "intermittent", "brief", "fleeting"]),
    "chronic": (["persistent", "long-standing", "ongoing", "deep-seated"], ["temporary", "brief", "fleeting", "short-lived"]),
    "acute": (["severe", "intense", "sharp", "critical"], ["mild", "minor", "slight", "moderate"]),
    "stringent": (["strict", "rigorous", "tight", "demanding"], ["lax", "lenient", "loose", "permissive"]),
    "strict": (["stringent", "rigorous", "firm", "tight"], ["lenient", "lax", "permissive", "loose"]),
    "vulnerable": (["susceptible", "exposed", "at-risk", "fragile"], ["resilient", "protected", "secure", "invulnerable"]),
    "susceptible": (["vulnerable", "prone", "exposed", "sensitive"], ["immune", "resistant", "resilient", "impervious"]),
    "fragile": (["delicate", "vulnerable", "brittle", "precarious"], ["robust", "resilient", "sturdy", "durable"]),
    "robust": (["strong", "resilient", "sturdy", "vigorous"], ["fragile", "weak", "feeble", "brittle"]),
    "resilient": (["adaptable", "robust", "tough", "durable"], ["fragile", "vulnerable", "brittle", "weak"]),
    "conducive": (["favorable", "advantageous", "beneficial", "helpful"], ["detrimental", "unfavorable", "harmful", "counterproductive"]),
    "counterproductive": (["harmful", "detrimental", "self-defeating", "adverse"], ["productive", "beneficial", "effective", "helpful"]),
    "detrimental": (["harmful", "damaging", "adverse", "injurious"], ["beneficial", "helpful", "favorable", "constructive"]),
    "beneficial": (["advantageous", "helpful", "favorable", "constructive"], ["detrimental", "harmful", "adverse", "damaging"]),
    "adverse": (["unfavorable", "harmful", "negative", "detrimental"], ["favorable", "beneficial", "positive", "supportive"]),
    "favorable": (["advantageous", "positive", "beneficial", "supportive"], ["unfavorable", "adverse", "negative", "hostile"]),
    "affordable": (["reasonably priced", "budget-friendly", "low-cost", "accessible"], ["expensive", "costly", "prohibitive", "unaffordable"]),
    "prohibitive": (["exorbitant", "unaffordable", "excessive", "steep"], ["affordable", "reasonable", "modest", "accessible"]),
    "inclusive": (["welcoming", "equitable", "all-encompassing", "broad"], ["exclusive", "exclusionary", "restrictive", "discriminatory"]),
    "equitable": (["fair", "just", "impartial", "even-handed"], ["unfair", "inequitable", "biased", "unequal"]),
    "transparent": (["open", "clear", "accountable", "candid"], ["opaque", "secretive", "obscure", "hidden"]),
    "opaque": (["obscure", "unclear", "secretive", "nontransparent"], ["transparent", "clear", "open", "explicit"]),
    "nascent": (["emerging", "fledgling", "early-stage", "developing"], ["mature", "established", "declining", "obsolete"]),
    "burgeoning": (["booming", "flourishing", "thriving", "expanding"], ["shrinking", "declining", "stagnant", "dwindling"]),
    "stagnant": (["sluggish", "static", "dormant", "motionless"], ["dynamic", "booming", "thriving", "vibrant"]),
    "sluggish": (["slow", "stagnant", "lethargic", "lackluster"], ["brisk", "rapid", "vigorous", "booming"]),
    "rapid": (["swift", "fast", "brisk", "accelerated"], ["slow", "gradual", "sluggish", "leisurely"]),
    "gradual": (["steady", "incremental", "measured", "progressive"], ["abrupt", "sudden", "rapid", "drastic"]),
    "radical": (["sweeping", "far-reaching", "drastic", "fundamental"], ["moderate", "minor", "incremental", "conservative"]),
    "substantial": (["considerable", "significant", "sizable", "major"], ["minimal", "negligible", "slight", "trivial"]),
    "significant": (["substantial", "considerable", "notable", "major"], ["negligible", "minor", "insignificant", "marginal"]),
    "negligible": (["trivial", "insignificant", "minimal", "marginal"], ["significant", "substantial", "major", "considerable"]),
    "vital": (["crucial", "essential", "indispensable", "critical"], ["trivial", "minor", "inessential", "negligible"]),
    "crucial": (["vital", "critical", "essential", "pivotal"], ["trivial", "minor", "unimportant", "negligible"]),
    "pervasive": (["widespread", "ubiquitous", "prevalent", "omnipresent"], ["rare", "scarce", "localized", "isolated"]),
    "widespread": (["prevalent", "pervasive", "extensive", "commonplace"], ["rare", "localized", "isolated", "scarce"]),
    "scarce": (["rare", "limited", "insufficient", "sparse"], ["abundant", "plentiful", "ample", "copious"]),
    "abundant": (["plentiful", "ample", "copious", "rich"], ["scarce", "sparse", "limited", "rare"]),
    "adequate": (["sufficient", "satisfactory", "ample", "acceptable"], ["inadequate", "insufficient", "deficient", "lacking"]),
    "inadequate": (["insufficient", "deficient", "lacking", "substandard"], ["adequate", "sufficient", "ample", "satisfactory"]),
    "excessive": (["inordinate", "undue", "extreme", "immoderate"], ["moderate", "reasonable", "restrained", "modest"]),
    "unpretentious": (["modest", "simple", "down-to-earth", "humble"], ["pretentious", "ostentatious", "extravagant", "flashy"]),
    "tailored": (["customized", "personalized", "bespoke", "targeted"], ["generic", "standardized", "uniform", "one-size-fits-all"]),
    "integrated": (["unified", "cohesive", "interconnected", "consolidated"], ["fragmented", "isolated", "disconnected", "segregated"]),
    "negligent": (["careless", "reckless", "irresponsible", "remiss"], ["diligent", "careful", "conscientious", "vigilant"]),
    "lawful": (["legal", "legitimate", "authorized", "licit"], ["unlawful", "illegal", "illicit", "unauthorized"]),
    "unlawful": (["illegal", "illicit", "unauthorized", "unlicensed"], ["lawful", "legal", "legitimate", "authorized"]),
    "unauthorized": (["unlicensed", "unapproved", "illegal", "unofficial"], ["authorized", "approved", "official", "licensed"]),
    "crowded": (["congested", "packed", "overcrowded", "thronged"], ["empty", "deserted", "uncrowded", "quiet"]),
    "overcrowded": (["congested", "packed", "crammed", "jam-packed"], ["uncrowded", "spacious", "empty", "deserted"]),
    "dystopian": (["bleak", "apocalyptic", "nightmarish", "oppressive"], ["utopian", "idyllic", "hopeful", "idealistic"]),
    "tactile": (["hands-on", "physical", "palpable", "touch-based"], ["virtual", "intangible", "digital", "remote"]),
    "grassroots": (["community-led", "bottom-up", "local", "citizen-driven"], ["top-down", "centralized", "elitist", "state-imposed"]),
    "preferential": (["favorable", "privileged", "advantaged", "special"], ["unfavorable", "punitive", "discriminatory", "standard"]),
    "low-impact": (["eco-friendly", "sustainable", "green", "minimal-footprint"], ["high-impact", "polluting", "resource-intensive", "destructive"]),
    "long-standing": (["established", "enduring", "deep-rooted", "veteran"], ["new", "recent", "short-lived", "temporary"]),
    "nature-based": (["ecological", "eco-engineered", "green", "natural"], ["artificial", "synthetic", "man-made", "engineered"]),
    "centuries-old": (["ancient", "time-honored", "historic", "traditional"], ["modern", "recent", "contemporary", "novel"]),
    "intergenerational": (["cross-generational", "multi-generational"], ["single-generation", "intragenerational"]),
    "persistent": (["enduring", "ongoing", "chronic", "relentless"], ["temporary", "fleeting", "brief", "sporadic"]),
    "severe": (["acute", "harsh", "intense", "extreme"], ["mild", "gentle", "moderate", "slight"]),
    "drastic": (["radical", "extreme", "sweeping", "severe"], ["mild", "moderate", "gradual", "minor"]),
    "lucrative": (["profitable", "remunerative", "rewarding", "high-yielding"], ["unprofitable", "loss-making", "unrewarding", "costly"]),
    "viable": (["feasible", "workable", "practical", "sustainable"], ["unviable", "impractical", "unworkable", "unfeasible"]),
    "feasible": (["viable", "workable", "achievable", "practical"], ["unfeasible", "impractical", "impossible", "unworkable"]),
    "rigorous": (["strict", "stringent", "thorough", "exacting"], ["lax", "lenient", "superficial", "sloppy"]),
    "comprehensive": (["thorough", "extensive", "all-encompassing", "exhaustive"], ["partial", "limited", "incomplete", "narrow"]),
    "fragmented": (["divided", "disconnected", "splintered", "disjointed"], ["unified", "integrated", "cohesive", "consolidated"]),
    "cohesive": (["unified", "integrated", "harmonious", "tight-knit"], ["fragmented", "divided", "disjointed", "fractured"]),
    "volatile": (["unstable", "unpredictable", "turbulent", "erratic"], ["stable", "steady", "predictable", "calm"]),
    "precarious": (["unstable", "insecure", "fragile", "uncertain"], ["secure", "stable", "safe", "solid"]),
    "rampant": (["unchecked", "widespread", "uncontrolled", "rife"], ["contained", "controlled", "rare", "curbed"]),
    "escalating": (["rising", "mounting", "intensifying", "surging"], ["declining", "falling", "subsiding", "easing"]),
    "dwindling": (["shrinking", "declining", "diminishing", "falling"], ["growing", "expanding", "rising", "surging"]),
    "mounting": (["growing", "rising", "escalating", "intensifying"], ["declining", "diminishing", "easing", "subsiding"]),
    "soaring": (["skyrocketing", "surging", "rocketing", "escalating"], ["plummeting", "plunging", "falling", "slumping"]),
    "plummeting": (["plunging", "tumbling", "nosediving", "slumping"], ["soaring", "surging", "skyrocketing", "climbing"]),
    "thriving": (["flourishing", "booming", "prosperous", "vibrant"], ["struggling", "declining", "stagnant", "ailing"]),
    "entrenched": (["deep-rooted", "ingrained", "established", "fixed"], ["temporary", "fleeting", "superficial", "unsettled"]),
    "deep-rooted": (["entrenched", "ingrained", "long-standing", "embedded"], ["superficial", "temporary", "recent", "passing"]),
    "unsustainable": (["untenable", "unviable", "unsupportable", "exhausting"], ["sustainable", "viable", "enduring", "renewable"]),
    "sustainable": (["viable", "eco-friendly", "enduring", "long-lasting"], ["unsustainable", "untenable", "depleting", "destructive"]),
    "accessible": (["available", "open", "reachable", "approachable"], ["inaccessible", "restricted", "unavailable", "exclusive"]),
    "inaccessible": (["unreachable", "off-limits", "restricted", "unavailable"], ["accessible", "reachable", "open", "available"]),
    "mandatory": (["compulsory", "obligatory", "required", "binding"], ["optional", "voluntary", "discretionary", "elective"]),
    "compulsory": (["mandatory", "obligatory", "required", "enforced"], ["voluntary", "optional", "elective", "discretionary"]),
    "voluntary": (["optional", "discretionary", "elective", "unforced"], ["mandatory", "compulsory", "obligatory", "forced"]),
    "obsolete": (["outdated", "antiquated", "outmoded", "archaic"], ["modern", "current", "cutting-edge", "up-to-date"]),
    "outdated": (["obsolete", "antiquated", "outmoded", "dated"], ["modern", "up-to-date", "current", "contemporary"]),
    "cutting-edge": (["state-of-the-art", "pioneering", "advanced", "innovative"], ["outdated", "obsolete", "antiquated", "conventional"]),
    "pragmatic": (["practical", "realistic", "sensible", "matter-of-fact"], ["idealistic", "impractical", "unrealistic", "dogmatic"]),
    "lenient": (["lax", "permissive", "tolerant", "mild"], ["strict", "stringent", "harsh", "rigorous"]),
    "punitive": (["harsh", "penal", "severe", "stringent"], ["lenient", "mild", "favorable", "forgiving"]),
    "ambitious": (["bold", "aspirational", "far-reaching", "enterprising"], ["modest", "cautious", "unambitious", "timid"]),
    "elevated": (["high", "heightened", "inflated", "raised"], ["low", "reduced", "depressed", "subdued"]),
    "heightened": (["elevated", "intensified", "increased", "sharpened"], ["reduced", "diminished", "lowered", "muted"]),
    "stubbornly": (["persistently", "obstinately", "tenaciously", "steadfastly"], ["easily", "readily", "quickly", "flexibly"]),
    "cross-border": (["transnational", "international", "transboundary", "multinational"], ["domestic", "local", "internal", "national"]),
    "regional": (["area-wide", "zone-wide", "localized", "cross-regional"], ["global", "international", "worldwide"]),
    "global": (["worldwide", "international", "planetary", "universal"], ["local", "domestic", "regional", "parochial"]),
    "bilateral": (["two-way", "mutual", "reciprocal", "joint"], ["unilateral", "one-sided", "multilateral"]),
    "strategic": (["planned", "calculated", "long-term", "deliberate"], ["tactical", "ad-hoc", "short-sighted", "unplanned"]),
    "domestic": (["national", "internal", "home-grown", "local"], ["foreign", "international", "overseas", "external"]),
    "relentless": (["unyielding", "persistent", "incessant", "unremitting"], ["intermittent", "sporadic", "mild", "temporary"]),
    "illicit": (["illegal", "unlawful", "unauthorized", "clandestine"], ["lawful", "legal", "legitimate", "authorized"]),
    "statutory": (["legal", "legislated", "mandated", "lawful"], ["voluntary", "informal", "unlawful", "discretionary"]),
    "clandestine": (["secret", "covert", "underground", "illicit"], ["open", "transparent", "public", "overt"]),
    "chronically": (["persistently", "constantly", "perpetually", "continually"], ["temporarily", "briefly", "occasionally", "rarely"]),
    "enduring": (["lasting", "long-standing", "persistent", "abiding"], ["fleeting", "temporary", "brief", "transient"]),
    "international": (["global", "worldwide", "transnational", "cross-border"], ["domestic", "local", "national", "internal"]),
    "long-term": (["prolonged", "extended", "lasting", "multi-year"], ["short-term", "brief", "temporary", "immediate"]),
    "targeted": (["focused", "tailored", "specific", "pinpoint"], ["broad", "untargeted", "indiscriminate", "blanket"]),
    "dedicated": (["committed", "specialized", "purpose-built", "devoted"], ["general-purpose", "shared", "half-hearted", "casual"]),
    "automated": (["mechanized", "computerized", "robotic", "autonomous"], ["manual", "human-operated", "hand-operated", "labor-intensive"]),
    "urban": (["metropolitan", "city", "municipal", "built-up"], ["rural", "countryside", "agricultural", "pastoral"]),
    "digital": (["electronic", "online", "virtual", "computerized"], ["analog", "physical", "paper-based", "offline"]),
    "cross-cultural": (["intercultural", "multicultural", "transcultural", "diverse"], ["monocultural", "insular", "parochial", "homogeneous"]),
    "acutely": (["severely", "sharply", "intensely", "deeply"], ["mildly", "slightly", "marginally", "barely"]),
    "unregulated": (["unchecked", "uncontrolled", "unsupervised", "unrestricted"], ["regulated", "controlled", "supervised", "monitored"]),
    "structural": (["systemic", "fundamental", "underlying", "deep-seated"], ["superficial", "temporary", "cyclical", "surface-level"]),
    "vibrant": (["lively", "thriving", "dynamic", "energetic"], ["stagnant", "dull", "lifeless", "sluggish"]),
    "steep": (["sharp", "precipitous", "dramatic", "substantial"], ["gradual", "modest", "gentle", "slight"]),
    "phased": (["gradual", "staged", "incremental", "step-by-step"], ["abrupt", "immediate", "sudden", "all-at-once"]),
    "flagship": (["premier", "leading", "showcase", "signature"], ["secondary", "minor", "peripheral", "entry-level"]),
    "disproportionately": (["unequally", "excessively", "unevenly", "unduly"], ["proportionately", "equally", "evenly", "fairly"]),
    "systemic": (["structural", "pervasive", "institutional", "deep-rooted"], ["isolated", "localized", "incidental", "sporadic"]),
    "reciprocal": (["mutual", "two-way", "shared", "bilateral"], ["one-sided", "unilateral", "unreciprocated", "asymmetric"]),
    "competitive": (["rivalrous", "fierce", "cutthroat", "contested"], ["uncompetitive", "monopolistic", "protected", "complacent"]),
    "lax": (["lenient", "loose", "slack", "permissive"], ["strict", "stringent", "rigorous", "tight"]),
    "specialized": (["dedicated", "niche", "tailored", "expert"], ["general", "broad", "unspecialized", "generic"]),
    "transnational": (["cross-border", "international", "multinational", "global"], ["domestic", "local", "national", "internal"]),
    "premature": (["hasty", "untimely", "early", "rushed"], ["timely", "overdue", "delayed", "well-timed"]),
    "proactive": (["preemptive", "forward-looking", "preventive", "anticipatory"], ["reactive", "passive", "belated", "complacent"]),
    "divergent": (["differing", "contrasting", "conflicting", "disparate"], ["convergent", "aligned", "similar", "identical"]),
    "reluctant": (["hesitant", "unwilling", "averse", "disinclined"], ["eager", "willing", "enthusiastic", "ready"]),
    "unconventional": (["unorthodox", "innovative", "nontraditional", "novel"], ["conventional", "traditional", "orthodox", "standard"]),
    "landmark": (["historic", "groundbreaking", "watershed", "milestone"], ["routine", "ordinary", "minor", "unremarkable"]),
    "nationwide": (["national", "countrywide", "statewide", "all-encompassing"], ["local", "regional", "localized", "municipal"]),
    "sweeping": (["far-reaching", "broad", "extensive", "comprehensive"], ["narrow", "limited", "minor", "modest"]),
    "hazardous": (["dangerous", "perilous", "risky", "unsafe"], ["safe", "harmless", "non-hazardous", "secure"]),
    "streamlined": (["simplified", "efficient", "optimized", "modernized"], ["cumbersome", "bureaucratic", "convoluted", "inefficient"]),
    "unilateral": (["one-sided", "independent", "single-handed", "autonomous"], ["bilateral", "multilateral", "joint", "mutual"]),
    "unwavering": (["steadfast", "resolute", "unflinching", "firm"], ["wavering", "hesitant", "fickle", "inconsistent"]),
    "upward": (["rising", "ascending", "climbing", "growing"], ["downward", "declining", "falling", "descending"]),
    "widening": (["expanding", "broadening", "growing", "deepening"], ["narrowing", "shrinking", "closing", "diminishing"]),
    "abrupt": (["sudden", "sharp", "unexpected", "precipitous"], ["gradual", "smooth", "measured", "steady"]),
    "seamless": (["smooth", "effortless", "uninterrupted", "frictionless"], ["clunky", "disjointed", "fragmented", "disrupted"]),
    "stark": (["sharp", "striking", "pronounced", "glaring"], ["subtle", "mild", "faint", "blurred"]),
    "surging": (["soaring", "booming", "escalating", "skyrocketing"], ["plummeting", "slumping", "declining", "falling"]),
    "coordinated": (["synchronized", "joint", "unified", "concerted"], ["uncoordinated", "fragmented", "chaotic", "disjointed"]),
    "precipitous": (["steep", "sharp", "abrupt", "sudden"], ["gradual", "gentle", "steady", "modest"]),
    "emerging": (["nascent", "rising", "developing", "fledgling"], ["established", "mature", "declining", "obsolete"]),
    "bespoke": (["tailored", "customized", "personalized", "made-to-order"], ["generic", "mass-produced", "standardized", "off-the-shelf"]),
    "pivotal": (["crucial", "decisive", "vital", "central"], ["trivial", "minor", "marginal", "inconsequential"]),
    "catastrophic": (["devastating", "disastrous", "calamitous", "ruinous"], ["minor", "harmless", "beneficial", "manageable"]),
    "large-scale": (["extensive", "massive", "widespread", "broad"], ["small-scale", "minor", "limited", "localized"]),
    "high-profile": (["prominent", "well-publicized", "notable", "prestigious"], ["low-profile", "obscure", "quiet", "unnoticed"]),
    "hands-on": (["practical", "interactive", "experiential", "applied"], ["theoretical", "passive", "remote", "abstract"]),
    "subsidized": (["state-funded", "discounted", "financially backed", "underwritten"], ["unsubsidized", "full-price", "self-funded", "commercial"]),
    "critical": (["crucial", "vital", "essential", "decisive"], ["trivial", "minor", "inessential", "negligible"]),
    "substandard": (["inferior", "inadequate", "poor-quality", "deficient"], ["high-quality", "superior", "exemplary", "top-tier"]),
    "transboundary": (["cross-border", "transnational", "international", "interstate"], ["domestic", "local", "internal", "national"]),
    "impervious": (["immune", "resistant", "unaffected", "impenetrable"], ["vulnerable", "susceptible", "exposed", "sensitive"]),
    "prohibitively": (["excessively", "exorbitantly", "impossibly", "unaffordably"], ["affordably", "reasonably", "modestly", "cheaply"]),
    "unchecked": (["uncontrolled", "unrestrained", "rampant", "unbridled"], ["controlled", "curbed", "regulated", "contained"]),
    "strained": (["tense", "overburdened", "stretched", "pressured"], ["relaxed", "cordial", "comfortable", "unburdened"]),
    "synchronized": (["coordinated", "aligned", "harmonized", "concurrent"], ["unsynchronized", "desynchronized", "disjointed", "uncoordinated"]),
    "glaring": (["blatant", "obvious", "flagrant", "conspicuous"], ["subtle", "hidden", "minor", "inconspicuous"]),
    "informal": (["unofficial", "unregulated", "casual", "unstructured"], ["formal", "official", "structured", "regulated"]),
    "interdisciplinary": (["cross-disciplinary", "multidisciplinary", "transdisciplinary", "cross-field"], ["single-discipline", "siloed", "narrow", "isolated"]),
    "extended": (["prolonged", "lengthy", "protracted", "expanded"], ["brief", "short", "curtailed", "limited"]),
    "rapidly": (["swiftly", "quickly", "sharply", "steeply"], ["slowly", "gradually", "sluggishly", "marginally"]),
    "rare": (["scarce", "uncommon", "infrequent", "unusual"], ["common", "frequent", "widespread", "abundant"]),
    "sovereign": (["independent", "autonomous", "self-governing", "national"], ["dependent", "subordinate", "foreign-controlled", "colonial"]),
    "subdued": (["muted", "restrained", "modest", "sluggish"], ["buoyant", "vigorous", "booming", "intense"]),
    "unhurried": (["leisurely", "relaxed", "measured", "deliberate"], ["rushed", "hurried", "frantic", "hasty"]),
    "cumulative": (["compounding", "accumulated", "aggregate", "collective"], ["isolated", "single", "one-off", "individual"]),
    "overseas": (["foreign", "international", "abroad", "offshore"], ["domestic", "local", "home-grown", "national"]),
    "asymmetric": (["uneven", "imbalanced", "lopsided", "unequal"], ["symmetric", "balanced", "equal", "even"]),
    "fiercely": (["intensely", "keenly", "vigorously", "ferociously"], ["mildly", "weakly", "passively", "half-heartedly"]),
    "autonomous": (["independent", "self-governing", "self-reliant", "self-directed"], ["dependent", "controlled", "subordinate", "supervised"]),
    "historic": (["landmark", "momentous", "unprecedented", "groundbreaking"], ["ordinary", "routine", "minor", "unremarkable"]),
    "offshore": (["overseas", "foreign", "external", "cross-border"], ["onshore", "domestic", "local", "internal"]),
    "stalled": (["halted", "stagnant", "deadlocked", "frozen"], ["advancing", "accelerating", "booming", "progressing"]),
    "multilateral": (["multi-party", "international", "collective", "joint"], ["unilateral", "one-sided", "bilateral", "isolated"]),
    "accelerated": (["expedited", "fast-tracked", "rapid", "heightened"], ["slowed", "delayed", "gradual", "decelerated"]),
    "compelling": (["persuasive", "convincing", "powerful", "cogent"], ["weak", "unconvincing", "feeble", "unpersuasive"]),
    "coercive": (["forceful", "compulsory", "oppressive", "heavy-handed"], ["voluntary", "persuasive", "consensual", "cooperative"]),
    "lifelong": (["permanent", "enduring", "lasting", "continuous"], ["temporary", "brief", "short-lived", "fleeting"]),
    "capital-intensive": (["high-investment", "cost-heavy", "asset-heavy", "resource-intensive"], ["capital-light", "low-cost", "asset-light", "lean"]),
    "critically": (["severely", "acutely", "vitally", "gravely"], ["mildly", "slightly", "marginally", "trivially"]),
    "merit-based": (["meritocratic", "performance-based", "ability-based", "fair"], ["nepotistic", "biased", "arbitrary", "discriminatory"]),
    "meticulously": (["carefully", "thoroughly", "painstakingly", "rigorously"], ["carelessly", "sloppily", "hastily", "negligently"]),
    "broad-based": (["widespread", "comprehensive", "inclusive", "wide-ranging"], ["narrow", "concentrated", "limited", "selective"]),
    "evocative": (["vivid", "expressive", "moving", "suggestive"], ["bland", "uninspiring", "flat", "dull"]),
    "instrumental": (["pivotal", "crucial", "decisive", "essential"], ["irrelevant", "minor", "inessential", "peripheral"]),
    "widely": (["broadly", "extensively", "universally", "commonly"], ["narrowly", "rarely", "scarcely", "seldom"]),
    "nocturnal": (["nighttime", "after-dark", "overnight", "late-night"], ["daytime", "diurnal", "daylight"]),
    "disproportionate": (["excessive", "uneven", "imbalanced", "lopsided"], ["proportionate", "balanced", "fair", "even"]),
    "prestigious": (["esteemed", "renowned", "distinguished", "eminent"], ["obscure", "disreputable", "minor", "unremarkable"]),
    "nostalgic": (["sentimental", "reminiscent", "wistful", "retrospective"], ["forward-looking", "unsentimental", "modernist", "detached"]),
    "ethical": (["moral", "principled", "responsible", "virtuous"], ["unethical", "immoral", "corrupt", "unscrupulous"]),
    "state-backed": (["government-backed", "publicly funded", "state-sponsored", "subsidized"], ["privately funded", "independent", "unsubsidized", "commercial"]),
    "intricate": (["complex", "elaborate", "detailed", "sophisticated"], ["simple", "plain", "basic", "straightforward"]),
    "high-stakes": (["high-risk", "critical", "consequential", "pivotal"], ["low-stakes", "minor", "trivial", "routine"]),
    "binding": (["mandatory", "enforceable", "obligatory", "compulsory"], ["non-binding", "optional", "voluntary", "advisory"]),
    "skewed": (["biased", "distorted", "lopsided", "imbalanced"], ["balanced", "unbiased", "even", "fair"]),
    "speculative": (["risky", "conjectural", "uncertain", "unproven"], ["proven", "guaranteed", "certain", "conservative"]),
    "spontaneous": (["unplanned", "impromptu", "organic", "natural"], ["planned", "premeditated", "staged", "scripted"]),
    "understated": (["subtle", "restrained", "modest", "low-key"], ["ostentatious", "flamboyant", "exaggerated", "flashy"]),
    "unlicensed": (["unauthorized", "unregulated", "illegal", "unapproved"], ["licensed", "authorized", "regulated", "approved"]),
    "intimate": (["close-knit", "personal", "cozy", "familiar"], ["impersonal", "distant", "formal", "detached"]),
    "lingering": (["persistent", "enduring", "prolonged", "remaining"], ["fleeting", "brief", "passing", "short-lived"]),
    "structurally": (["fundamentally", "systemically", "deeply", "inherently"], ["superficially", "temporarily", "marginally", "cyclically"]),
    "coveted": (["sought-after", "prized", "prestigious", "envied"], ["unwanted", "undesirable", "overlooked", "shunned"]),
    "lauded": (["praised", "acclaimed", "celebrated", "commended"], ["criticized", "condemned", "denounced", "derided"]),
    "deep-seated": (["entrenched", "ingrained", "deep-rooted", "persistent"], ["superficial", "temporary", "passing", "recent"]),
    "localized": (["local", "regional", "contained", "area-specific"], ["widespread", "global", "nationwide", "universal"]),
    "shrinking": (["contracting", "dwindling", "declining", "diminishing"], ["growing", "expanding", "booming", "surging"]),
    "consecutive": (["successive", "back-to-back", "uninterrupted", "sequential"], ["intermittent", "sporadic", "non-consecutive", "irregular"]),
    "immersive": (["engaging", "absorbing", "all-encompassing", "deeply engaging"], ["superficial", "passive", "detached", "unengaging"]),
    "disciplined": (["rigorous", "methodical", "restrained", "controlled"], ["undisciplined", "erratic", "reckless", "lax"]),
    "discretionary": (["optional", "non-essential", "flexible", "voluntary"], ["mandatory", "essential", "fixed", "obligatory"]),
    "subterranean": (["underground", "below-ground", "subsurface"], ["above-ground", "surface", "overground"]),
    "receptive": (["open", "welcoming", "responsive", "amenable"], ["resistant", "hostile", "closed", "unreceptive"]),
    "selective": (["choosy", "discriminating", "targeted", "exclusive"], ["indiscriminate", "inclusive", "open", "broad"]),
    "upscale": (["upmarket", "high-end", "luxury", "premium"], ["budget", "low-end", "downmarket", "affordable"]),
    "buoyant": (["booming", "resilient", "upbeat", "thriving"], ["sluggish", "depressed", "stagnant", "gloomy"]),
    "cascading": (["rippling", "compounding", "domino-effect", "snowballing"], ["isolated", "contained", "standalone", "limited"]),
    "preventive": (["proactive", "precautionary", "protective", "deterrent"], ["reactive", "curative", "remedial", "belated"]),
    "rigid": (["inflexible", "strict", "stiff", "unyielding"], ["flexible", "adaptable", "lenient", "elastic"]),
    "communal": (["shared", "collective", "public", "community-wide"], ["private", "individual", "personal", "exclusive"]),
    "predatory": (["exploitative", "rapacious", "abusive", "cutthroat"], ["fair", "ethical", "protective", "reasonable"]),
    "endemic": (["widespread", "pervasive", "entrenched", "ingrained"], ["rare", "isolated", "sporadic", "foreign"]),
    "independent": (["autonomous", "self-reliant", "unaffiliated", "sovereign"], ["dependent", "affiliated", "subordinate", "controlled"]),
    "prized": (["cherished", "treasured", "coveted", "valued"], ["worthless", "unwanted", "neglected", "disregarded"]),
    "fierce": (["intense", "cutthroat", "relentless", "heated"], ["mild", "gentle", "weak", "half-hearted"]),
    "steady": (["consistent", "stable", "gradual", "sustained"], ["erratic", "volatile", "unstable", "fluctuating"]),
    "modest": (["moderate", "humble", "restrained", "limited"], ["lavish", "excessive", "ambitious", "extravagant"]),
    "heavily": (["strongly", "deeply", "extensively", "substantially"], ["lightly", "slightly", "minimally", "marginally"]),
    "highly": (["extremely", "deeply", "exceptionally", "remarkably"], ["barely", "minimally", "poorly", "hardly"]),
    "deeply": (["profoundly", "intensely", "strongly", "thoroughly"], ["superficially", "slightly", "marginally", "lightly"]),
    "severely": (["acutely", "gravely", "sharply", "drastically"], ["mildly", "slightly", "minimally", "gently"]),
    "increasingly": (["progressively", "steadily", "ever more", "continually"], ["decreasingly", "less and less", "diminishingly"]),
    "rising": (["growing", "climbing", "surging", "escalating"], ["falling", "declining", "dropping", "shrinking"]),
    "foreign": (["overseas", "international", "external", "alien"], ["domestic", "local", "native", "national"]),
    "public": (["civic", "municipal", "state-run", "communal"], ["private", "commercial", "personal", "exclusive"]),
    "commercial": (["business", "for-profit", "market-driven", "trade"], ["non-commercial", "non-profit", "public", "charitable"]),
    "joint": (["collaborative", "shared", "combined", "mutual"], ["separate", "solo", "unilateral", "independent"]),
    "curated": (["handpicked", "tailored", "selected", "thoughtfully assembled"], ["random", "unfiltered", "generic", "haphazard"]),
    "unspoiled": (["pristine", "untouched", "preserved", "immaculate"], ["spoiled", "degraded", "polluted", "ruined"]),
    "nuanced": (["subtle", "balanced", "sophisticated", "refined"], ["simplistic", "crude", "one-dimensional", "blunt"]),
    "philanthropic": (["charitable", "humanitarian", "altruistic", "benevolent"], ["selfish", "for-profit", "commercial", "greedy"]),
    "unrivaled": (["unmatched", "unparalleled", "peerless", "unsurpassed"], ["ordinary", "mediocre", "inferior", "commonplace"]),
    "standardized": (["uniform", "consistent", "homogenized", "regulated"], ["customized", "bespoke", "inconsistent", "varied"]),
    "official": (["formal", "authorized", "sanctioned", "approved"], ["unofficial", "informal", "unauthorized", "unapproved"]),
    "major": (["significant", "substantial", "key", "principal"], ["minor", "trivial", "negligible", "marginal"]),
    "record-breaking": (["unprecedented", "historic", "all-time high", "unmatched"], ["ordinary", "mediocre", "modest", "routine"]),
    "unverified": (["unconfirmed", "unsubstantiated", "unproven", "unchecked"], ["verified", "confirmed", "authenticated", "proven"]),
    "holistic": (["comprehensive", "integrated", "all-encompassing", "whole-system"], ["fragmented", "piecemeal", "narrow", "partial"]),
    "indigenous": (["native", "aboriginal", "local", "original"], ["foreign", "imported", "non-native", "introduced"]),
    "balanced": (["equitable", "even-handed", "well-proportioned", "measured"], ["imbalanced", "skewed", "lopsided", "biased"]),
    "festive": (["celebratory", "joyous", "holiday", "jubilant"], ["somber", "gloomy", "dreary", "mournful"]),
    "high-value": (["premium", "lucrative", "high-margin", "valuable"], ["low-value", "cheap", "budget", "low-margin"]),
    "temporary": (["short-term", "provisional", "interim", "transient"], ["permanent", "lasting", "enduring", "long-term"]),
    "untapped": (["unexploited", "unused", "latent", "underutilized"], ["exhausted", "depleted", "saturated", "fully utilized"]),
    "overly": (["excessively", "unduly", "inordinately", "too"], ["insufficiently", "adequately", "moderately", "barely"]),
    "strictly": (["rigorously", "stringently", "rigidly", "firmly"], ["loosely", "leniently", "casually", "flexibly"]),
    "globally": (["worldwide", "internationally", "universally", "across the globe"], ["locally", "domestically", "regionally", "nationally"]),
    "ecologically": (["environmentally", "sustainably", "biologically", "greenly"], ["unsustainably", "destructively", "artificially"]),
    "internationally": (["globally", "worldwide", "across borders", "transnationally"], ["domestically", "locally", "nationally", "internally"]),
    "high": (["elevated", "substantial", "steep", "lofty"], ["low", "modest", "minimal", "depressed"]),
    "low": (["modest", "minimal", "depressed", "reduced"], ["high", "elevated", "steep", "soaring"]),
    "early": (["initial", "premature", "nascent", "preliminary"], ["late", "belated", "delayed", "final"]),
    "quiet": (["tranquil", "peaceful", "subdued", "serene"], ["noisy", "bustling", "chaotic", "rowdy"]),
    "heavy": (["substantial", "severe", "intense", "considerable"], ["light", "mild", "modest", "minimal"]),
    "rich": (["abundant", "wealthy", "affluent", "prosperous"], ["poor", "scarce", "impoverished", "barren"]),
    "open": (["transparent", "accessible", "unrestricted", "inclusive"], ["closed", "restricted", "secretive", "exclusive"]),
    "free": (["unrestricted", "complimentary", "unencumbered", "open"], ["restricted", "paid", "regulated", "constrained"]),
    "direct": (["straightforward", "immediate", "explicit", "firsthand"], ["indirect", "roundabout", "implicit", "mediated"]),
    "primary": (["main", "principal", "chief", "foremost"], ["secondary", "minor", "subordinate", "auxiliary"]),
    "eligible": (["qualified", "entitled", "permitted", "suitable"], ["ineligible", "disqualified", "unqualified", "excluded"]),
    "candid": (["frank", "honest", "outspoken", "unposed"], ["evasive", "guarded", "staged", "insincere"]),
    "annual": (["yearly", "once-a-year", "per-year"], ["monthly", "daily", "irregular", "one-off"]),
    "tiered": (["graded", "layered", "multi-level", "stratified"], ["flat", "uniform", "single-tier", "ungraded"]),
    "structured": (["organized", "systematic", "methodical", "orderly"], ["unstructured", "chaotic", "haphazard", "informal"]),
    "compounding": (["escalating", "multiplying", "intensifying", "snowballing"], ["diminishing", "easing", "subsiding", "offsetting"]),
    "compounded": (["aggravated", "worsened", "intensified", "amplified"], ["alleviated", "eased", "mitigated", "reduced"]),
    "bolstered": (["strengthened", "reinforced", "boosted", "fortified"], ["weakened", "undermined", "eroded", "diminished"]),
    "plagued": (["beset", "afflicted", "troubled", "hindered"], ["free from", "spared", "relieved", "untroubled"]),
    "rural": (["countryside", "agrarian", "non-urban", "pastoral"], ["urban", "metropolitan", "city", "industrial"]),
    "local": (["regional", "municipal", "community", "neighborhood"], ["global", "international", "national", "worldwide"]),
    "formal": (["official", "structured", "ceremonial", "conventional"], ["informal", "casual", "unofficial", "unstructured"]),
    "online": (["digital", "virtual", "internet-based", "web-based"], ["offline", "in-person", "physical", "face-to-face"]),
    "natural": (["organic", "unprocessed", "native", "inherent"], ["artificial", "synthetic", "man-made", "manufactured"]),
    "physical": (["tangible", "bodily", "material", "in-person"], ["virtual", "digital", "mental", "intangible"]),
    "personal": (["individual", "private", "intimate", "custom"], ["public", "impersonal", "collective", "institutional"]),
    "legal": (["lawful", "statutory", "legitimate", "authorized"], ["illegal", "unlawful", "illicit", "unauthorized"]),
    "academic": (["scholarly", "educational", "theoretical", "collegiate"], ["practical", "vocational", "hands-on", "applied"]),
    "residential": (["housing", "domestic", "neighborhood", "living"], ["commercial", "industrial", "business", "retail"]),
    "historical": (["historic", "past", "archival", "traditional"], ["contemporary", "modern", "current", "present-day"]),
    "seasonal": (["periodic", "cyclical", "intermittent", "time-limited"], ["year-round", "permanent", "continuous", "perennial"]),
    "diplomatic": (["intergovernmental", "foreign-policy", "bilateral", "official"], []),
    "daily": (["everyday", "day-to-day", "routine", "regular"], ["occasional", "rare", "sporadic", "infrequent"]),
    "persistent": (["enduring", "ongoing", "chronic", "relentless"], ["temporary", "fleeting", "brief", "sporadic"]),
}

# Irregular verb forms: base -> (past, past_participle, gerund, third_person)
IRREGULAR_VERBS = {
    "arise": ("arose", "arisen", "arising", "arises"),
    "bear": ("bore", "borne", "bearing", "bears"),
    "become": ("became", "become", "becoming", "becomes"),
    "begin": ("began", "begun", "beginning", "begins"),
    "break": ("broke", "broken", "breaking", "breaks"),
    "bring": ("brought", "brought", "bringing", "brings"),
    "build": ("built", "built", "building", "builds"),
    "choose": ("chose", "chosen", "choosing", "chooses"),
    "come": ("came", "come", "coming", "comes"),
    "cut": ("cut", "cut", "cutting", "cuts"),
    "deal": ("dealt", "dealt", "dealing", "deals"),
    "draw": ("drew", "drawn", "drawing", "draws"),
    "drive": ("drove", "driven", "driving", "drives"),
    "fall": ("fell", "fallen", "falling", "falls"),
    "fight": ("fought", "fought", "fighting", "fights"),
    "find": ("found", "found", "finding", "finds"),
    "forbid": ("forbade", "forbidden", "forbidding", "forbids"),
    "give": ("gave", "given", "giving", "gives"),
    "go": ("went", "gone", "going", "goes"),
    "grow": ("grew", "grown", "growing", "grows"),
    "hold": ("held", "held", "holding", "holds"),
    "keep": ("kept", "kept", "keeping", "keeps"),
    "lead": ("led", "led", "leading", "leads"),
    "leave": ("left", "left", "leaving", "leaves"),
    "let": ("let", "let", "letting", "lets"),
    "lose": ("lost", "lost", "losing", "loses"),
    "make": ("made", "made", "making", "makes"),
    "offset": ("offset", "offset", "offsetting", "offsets"),
    "overcome": ("overcame", "overcome", "overcoming", "overcomes"),
    "put": ("put", "put", "putting", "puts"),
    "rebuild": ("rebuilt", "rebuilt", "rebuilding", "rebuilds"),
    "rise": ("rose", "risen", "rising", "rises"),
    "run": ("ran", "run", "running", "runs"),
    "seek": ("sought", "sought", "seeking", "seeks"),
    "set": ("set", "set", "setting", "sets"),
    "shed": ("shed", "shed", "shedding", "sheds"),
    "shrink": ("shrank", "shrunk", "shrinking", "shrinks"),
    "shut": ("shut", "shut", "shutting", "shuts"),
    "split": ("split", "split", "splitting", "splits"),
    "spread": ("spread", "spread", "spreading", "spreads"),
    "take": ("took", "taken", "taking", "takes"),
    "undergo": ("underwent", "undergone", "undergoing", "undergoes"),
    "underwrite": ("underwrote", "underwritten", "underwriting", "underwrites"),
    "uphold": ("upheld", "upheld", "upholding", "upholds"),
    "upset": ("upset", "upset", "upsetting", "upsets"),
    "withhold": ("withheld", "withheld", "withholding", "withholds"),
    "withstand": ("withstood", "withstood", "withstanding", "withstands"),
}


STRICT_NOUNS = {
    "expansion": (["growth", "enlargement", "extension", "scaling"], ["contraction", "shrinkage", "reduction", "retrenchment"]),
    "growth": (["expansion", "rise", "upswing", "development"], ["decline", "contraction", "stagnation", "slump"]),
    "deficit": (["shortfall", "shortage", "gap", "deficiency"], ["surplus", "excess", "abundance", "oversupply"]),
    "shortage": (["scarcity", "deficit", "shortfall", "dearth"], ["surplus", "abundance", "oversupply", "glut"]),
    "surplus": (["excess", "abundance", "oversupply", "glut"], ["deficit", "shortage", "shortfall", "scarcity"]),
    "resilience": (["adaptability", "robustness", "toughness", "durability"], ["vulnerability", "fragility", "weakness", "brittleness"]),
    "vulnerability": (["susceptibility", "fragility", "exposure", "weakness"], ["resilience", "security", "protection", "robustness"]),
    "volatility": (["instability", "fluctuation", "turbulence", "unpredictability"], ["stability", "steadiness", "predictability", "calm"]),
    "stability": (["steadiness", "constancy", "equilibrium", "security"], ["instability", "volatility", "turbulence", "uncertainty"]),
    "scrutiny": (["inspection", "examination", "oversight", "review"], ["neglect", "indifference", "complacency", "inattention"]),
    "oversight": (["supervision", "monitoring", "regulation", "scrutiny"], ["neglect", "deregulation", "laxity", "inattention"]),
    "disruption": (["interruption", "upheaval", "disturbance", "turmoil"], ["continuity", "stability", "order", "harmony"]),
    "bottleneck": (["chokepoint", "constraint", "congestion", "logjam"], ["smooth flow", "efficiency", "surplus capacity"]),
    "bottlenecks": (["chokepoints", "constraints", "logjams", "impediments"], ["smooth flows", "efficiencies", "surplus capacity"]),
    "surge": (["spike", "upswing", "jump", "boom"], ["slump", "plunge", "drop", "decline"]),
    "surges": (["spikes", "upswings", "jumps", "waves"], ["slumps", "drops", "plummets", "declines"]),
    "rebound": (["recovery", "revival", "upswing", "comeback"], ["slump", "relapse", "downturn", "decline"]),
    "recovery": (["rebound", "revival", "upswing", "restoration"], ["decline", "recession", "collapse", "deterioration"]),
    "stagnation": (["standstill", "inertia", "sluggishness", "doldrums"], ["growth", "boom", "vitality", "momentum"]),
    "decline": (["downturn", "drop", "contraction", "deterioration"], ["growth", "rise", "surge", "expansion"]),
    "momentum": (["impetus", "drive", "traction", "velocity"], ["inertia", "stagnation", "slowdown", "stall"]),
    "compliance": (["adherence", "conformity", "observance", "obedience"], ["non-compliance", "violation", "breach", "defiance"]),
    "friction": (["tension", "conflict", "discord", "resistance"], ["harmony", "cooperation", "smoothness", "alignment"]),
    "rivalry": (["competition", "contention", "antagonism", "clash"], ["cooperation", "collaboration", "partnership", "alliance"]),
    "bias": (["prejudice", "partiality", "skew", "favoritism"], ["impartiality", "fairness", "neutrality", "objectivity"]),
    "depletion": (["exhaustion", "drain", "erosion", "reduction"], ["replenishment", "restoration", "accumulation", "surplus"]),
    "congestion": (["gridlock", "overcrowding", "bottleneck", "jam"], ["free flow", "clearance", "unobstructed flow"]),
    "erosion": (["decline", "deterioration", "weakening", "wear"], ["strengthening", "restoration", "buildup", "reinforcement"]),
    "integration": (["unification", "assimilation", "inclusion", "merger"], ["segregation", "isolation", "fragmentation", "exclusion"]),
    "fragmentation": (["division", "splintering", "disintegration", "fracturing"], ["integration", "unification", "consolidation", "cohesion"]),
    "transparency": (["openness", "clarity", "accountability", "candor"], ["opacity", "secrecy", "concealment", "obscurity"]),
    "accountability": (["responsibility", "answerability", "transparency", "liability"], ["impunity", "irresponsibility", "evasion", "unaccountability"]),
    "affordability": (["cost-effectiveness", "accessibility", "reasonableness"], ["unaffordability", "exorbitance", "prohibitive cost"]),
    "sustainability": (["viability", "durability", "longevity", "eco-viability"], ["unsustainability", "depletion", "exhaustion", "unviability"]),
    "autonomy": (["independence", "self-governance", "sovereignty", "self-rule"], ["dependence", "subordination", "control", "reliance"]),
    "prosperity": (["affluence", "wealth", "flourishing", "wellbeing"], ["poverty", "hardship", "austerity", "recession"]),
    "austerity": (["belt-tightening", "frugality", "fiscal restraint", "retrenchment"], ["stimulus", "extravagance", "abundance", "generous spending"]),
    "recession": (["downturn", "slump", "contraction", "depression"], ["boom", "expansion", "recovery", "upswing"]),
    "downturn": (["slump", "decline", "recession", "contraction"], ["upswing", "boom", "recovery", "expansion"]),
    "backlash": (["outcry", "pushback", "opposition", "resistance"], ["support", "approval", "endorsement", "applause"]),
    "consensus": (["agreement", "unanimity", "accord", "harmony"], ["disagreement", "dissent", "division", "discord"]),
    "deadlock": (["stalemate", "impasse", "standstill", "gridlock"], ["breakthrough", "resolution", "agreement", "progress"]),
    "impasse": (["deadlock", "stalemate", "standstill", "logjam"], ["breakthrough", "resolution", "compromise", "settlement"]),
    "breakthrough": (["milestone", "leap forward", "advance", "discovery"], ["setback", "deadlock", "impasse", "failure"]),
    "deterioration": (["decline", "degradation", "worsening", "decay"], ["improvement", "recovery", "restoration", "enhancement"]),
    "revival": (["renaissance", "resurgence", "comeback", "rejuvenation"], ["decline", "collapse", "decay", "demise"]),
    "exodus": (["mass departure", "outflow", "flight", "emigration"], ["influx", "inflow", "arrival", "immigration"]),
    "influx": (["inflow", "surge", "wave", "arrival"], ["exodus", "outflow", "departure", "drain"]),
    "inflows": (["influxes", "streams", "arrivals", "injections"], ["outflows", "drains", "exoduses", "withdrawals"]),
    "proliferation": (["spread", "expansion", "multiplication", "surge"], ["curtailment", "decline", "reduction", "containment"]),
    "incentives": (["inducements", "rewards", "perks", "motivators"], ["disincentives", "penalties", "deterrents", "sanctions"]),
    "subsidies": (["grants", "allowances", "financial aid", "subventions"], ["taxes", "levies", "tariffs", "penalties"]),
    "barriers": (["obstacles", "hurdles", "impediments", "roadblocks"], ["gateways", "openings", "enablers", "pathways"]),
    "constraints": (["limitations", "restrictions", "bottlenecks", "curbs"], ["freedoms", "flexibilities", "enablers", "expansions"]),
    "safeguards": (["protections", "precautions", "defenses", "guarantees"], ["vulnerabilities", "loopholes", "hazards", "risks"]),
    "inequality": (["disparity", "inequity", "imbalance", "gap"], ["equality", "equity", "parity", "fairness"]),
    "disparity": (["inequality", "gap", "imbalance", "divergence"], ["parity", "equality", "equivalence", "uniformity"]),
    "polarization": (["division", "fragmentation", "divergence", "estrangement"], ["unity", "consensus", "convergence", "cohesion"]),
    "marginalization": (["exclusion", "sidelining", "alienation", "disenfranchisement"], ["inclusion", "integration", "empowerment", "participation"]),
    "exploitation": (["abuse", "misuse", "mistreatment", "overuse"], ["protection", "stewardship", "conservation", "fair treatment"]),
    "negligence": (["carelessness", "neglect", "dereliction", "recklessness"], ["diligence", "vigilance", "care", "conscientiousness"]),
    "complacency": (["self-satisfaction", "apathy", "inertia", "inattention"], ["vigilance", "diligence", "urgency", "proactiveness"]),
    "apathy": (["indifference", "disengagement", "passivity", "unconcern"], ["enthusiasm", "engagement", "passion", "commitment"]),
    "skepticism": (["doubt", "distrust", "cynicism", "wariness"], ["trust", "confidence", "belief", "faith"]),
    "credibility": (["trustworthiness", "reliability", "legitimacy", "reputation"], ["distrust", "discredit", "unreliability", "doubt"]),
    "stewardship": (["custodianship", "guardianship", "management", "care"], ["neglect", "mismanagement", "exploitation", "abandonment"]),
    "degradation": (["deterioration", "decay", "decline", "ruin"], ["restoration", "preservation", "improvement", "rehabilitation"]),
    "conservation": (["preservation", "protection", "safeguarding", "stewardship"], ["destruction", "depletion", "exploitation", "waste"]),
    "preservation": (["conservation", "protection", "safeguarding", "maintenance"], ["destruction", "erosion", "neglect", "demolition"]),
    "restoration": (["rehabilitation", "revival", "reconstruction", "renewal"], ["destruction", "degradation", "demolition", "decay"]),
    "modernization": (["upgrading", "renovation", "overhaul", "updating"], ["obsolescence", "stagnation", "regression", "neglect"]),
    "diversification": (["broadening", "expansion", "branching out", "variation"], ["concentration", "specialization", "narrowing", "homogenization"]),
    "exposure": (["vulnerability", "susceptibility", "openness", "risk"], ["protection", "insulation", "shelter", "immunity"]),
    "pressure": (["strain", "burden", "stress", "demand"], ["relief", "ease", "relaxation", "respite"]),
    "gap": (["disparity", "divide", "shortfall", "chasm"], ["parity", "equality", "alignment", "convergence"]),
    "risk": (["hazard", "peril", "danger", "jeopardy"], ["safety", "security", "certainty", "protection"]),
    "crisis": (["emergency", "catastrophe", "calamity", "turmoil"], ["stability", "calm", "normalcy"]),
    "norms": (["standards", "conventions", "benchmarks", "practices"], []),
    "standards": (["benchmarks", "criteria", "norms", "guidelines"], []),
    "milestone": (["landmark", "breakthrough", "watershed", "turning point"], ["setback", "stumble", "regression", "failure"]),
    "transition": (["shift", "transformation", "conversion", "changeover"], ["stagnation", "continuity", "permanence", "status quo"]),
    "adaptation": (["adjustment", "modification", "acclimatization", "evolution"], ["rigidity", "inflexibility", "stagnation", "resistance"]),
    "hazard": (["danger", "risk", "peril", "threat"], ["safety", "security", "protection", "safeguard"]),
    "dominance": (["supremacy", "hegemony", "preeminence", "ascendancy"], ["subordination", "weakness", "decline", "marginality"]),
    "fallacy": (["misconception", "illusion", "flawed logic", "myth"], ["truth", "fact", "reality", "sound logic"]),
    "shift": (["transition", "change", "pivot", "realignment"], ["continuity", "stagnation", "permanence", "status quo"]),
    "shifts": (["transitions", "changes", "pivots", "realignments"], ["continuities", "stagnation", "permanence"]),
    "obligations": (["duties", "commitments", "responsibilities", "liabilities"], ["exemptions", "freedoms", "privileges", "waivers"]),
    "mandate": (["directive", "requirement", "order", "authority"], ["option", "exemption", "waiver", "prohibition"]),
    "assessment": (["evaluation", "appraisal", "review", "audit"], []),
    "intervention": (["involvement", "mediation", "action", "interference"], ["non-intervention", "inaction", "neglect", "laissez-faire"]),
    "initiative": (["program", "campaign", "drive", "undertaking"], []),
    "sanctuary": (["refuge", "haven", "shelter", "preserve"], []),
    "discipline": (["rigor", "restraint", "self-control", "order"], ["laxity", "indiscipline", "chaos", "recklessness"]),
    "financing": (["funding", "capital", "backing", "investment"], ["defunding", "divestment", "austerity", "insolvency"]),
    "connectivity": (["linkages", "integration", "access", "network reach"], ["isolation", "disconnection", "fragmentation", "remoteness"]),
    "mobility": (["movement", "flexibility", "agility", "fluidity"], ["immobility", "stagnation", "rigidity", "gridlock"]),
    "demand": (["appetite", "need", "requirement", "consumption"], ["supply", "surplus", "oversupply", "glut"]),
    "capacity": (["capability", "volume", "throughput", "potential"], ["incapacity", "shortfall", "limitation", "deficit"]),
    "costs": (["expenses", "expenditure", "charges", "outlays"], ["savings", "revenues", "profits", "subsidies"]),
    "heritage": (["legacy", "tradition", "patrimony", "birthright"], []),
    "craftsmanship": (["artistry", "workmanship", "skill", "mastery"], ["shoddiness", "amateurism", "clumsiness"]),
    "hospitality": (["warmth", "welcoming spirit", "generosity", "cordiality"], ["hostility", "coldness", "unwelcoming attitude", "aloofness"]),
    "gaps": (["disparities", "shortfalls", "divides", "deficits"], ["parities", "equalities", "alignments", "bridges"]),
    "risks": (["hazards", "dangers", "perils", "threats"], ["safeguards", "guarantees", "certainties", "protections"]),
    "gains": (["benefits", "profits", "advances", "improvements"], ["losses", "setbacks", "declines", "deficits"]),
    "limits": (["caps", "ceilings", "boundaries", "restrictions"], ["freedoms", "expansions", "unlimited scope"]),
    "boundaries": (["borders", "limits", "frontiers", "thresholds"], ["openness", "boundlessness", "integration"]),
    "claims": (["assertions", "allegations", "contentions", "demands"], ["denials", "refutations", "rebuttals", "disclaimers"]),
    "credentials": (["qualifications", "accreditation", "certifications", "track record"], []),
    "protocols": (["procedures", "guidelines", "standards", "rules"], []),
    "statutes": (["laws", "regulations", "ordinances", "acts"], []),
    "expectations": (["forecasts", "projections", "anticipation", "hopes"], []),
    "inflation": (["price surges", "rising prices", "cost escalation"], ["deflation", "price stability", "disinflation"]),
    "output": (["production", "yield", "throughput", "productivity"], ["shortfall", "deficit", "stagnation", "downtime"]),
    "evidence": (["proof", "data", "documentation", "corroboration"], []),
    "balance": (["equilibrium", "harmony", "parity", "stability"], ["imbalance", "disparity", "instability", "skew"]),
    "agreement": (["accord", "pact", "consensus", "settlement"], ["disagreement", "dispute", "deadlock", "conflict"]),
    "peak": (["zenith", "crest", "summit", "high point"], ["trough", "low point", "nadir", "slump"]),
    "habits": (["routines", "patterns", "behaviors", "practices"], []),
    "assets": (["holdings", "resources", "capital", "wealth"], ["liabilities", "debts", "deficits", "burdens"]),
    "investment": (["funding", "capital injection", "backing", "financing"], ["divestment", "withdrawal", "defunding", "disinvestment"]),
}

VOWEL_START_RE = re.compile(r"^[aeiou]", re.I)


def normalize_term(term: str) -> str:
    return re.sub(r"\s+", " ", term.lower().replace("’", "'").replace("‘", "'").replace("`", "'").strip())


def fnv1a32(s: str) -> int:
    h = 2166136261
    for ch in s:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def fix_article(prev_word: str, next_phrase: str) -> str:
    low = prev_word.lower()
    if low not in ("a", "an"):
        return prev_word
    first = next_phrase.strip().split()[0] if next_phrase.strip() else ""
    wants_an = bool(VOWEL_START_RE.match(first)) and not re.match(r"^(uni|use|eu|one|once)", first, re.I)
    if prev_word[0].isupper():
        return "An" if wants_an else "A"
    return "an" if wants_an else "a"


def inflect_verb(base_phrase: str, form: str) -> str:
    """Inflect the first word of a verb/verb-phrase cleanly using irregular table + regular rules."""
    parts = base_phrase.split(" ")
    v = parts[0].lower()
    if form == "base":
        return base_phrase
    if v in IRREGULAR_VERBS:
        past, pp, ing, s3 = IRREGULAR_VERBS[v]
        if form == "ing":
            parts[0] = ing
        elif form == "ed":
            parts[0] = past
        elif form == "s":
            parts[0] = s3
        return " ".join(parts)

    if form == "ing":
        if v.endswith("ie"):
            parts[0] = v[:-2] + "ying"
        elif v.endswith("e") and not v.endswith("ee"):
            parts[0] = v[:-1] + "ing"
        elif re.match(r"^[a-z]*[aeiou][bdgmnprt]$", v) and len(v) <= 5 and not v.endswith(("er", "en", "it", "al")):
            parts[0] = v + v[-1] + "ing"
        else:
            parts[0] = v + "ing"
    elif form == "ed":
        if v.endswith("e"):
            parts[0] = v + "d"
        elif v.endswith("y") and len(v) > 2 and v[-2] not in "aeiou":
            parts[0] = v[:-1] + "ied"
        elif re.match(r"^[a-z]*[aeiou][bdgmnprt]$", v) and len(v) <= 5 and not v.endswith(("er", "en", "it", "al")):
            parts[0] = v + v[-1] + "ed"
        else:
            parts[0] = v + "ed"
    elif form == "s":
        if v.endswith(("s", "x", "z", "ch", "sh", "o")):
            parts[0] = v + "es"
        elif v.endswith("y") and len(v) > 2 and v[-2] not in "aeiou":
            parts[0] = v[:-1] + "ies"
        else:
            parts[0] = v + "s"
    return " ".join(parts)


def detect_verb_base_and_form(token: str):
    w = token.lower()
    if w in STRICT_VERBS:
        return w, "base"
    # Check inflected forms of our strict verbs
    for base in STRICT_VERBS:
        if inflect_verb(base, "ing") == w:
            return base, "ing"
        if inflect_verb(base, "ed") == w:
            return base, "ed"
        if inflect_verb(base, "s") == w:
            return base, "s"
    return None, None


_VOWEL_EXC_RE = re.compile(r"^(u[ns]i|use|usu|util|uk|us|eu|one|once|utop|uber|uran|uric|u-turn)", re.I)
_CONS_EXC_RE = re.compile(r"^(hour|honest|honor|honour|heir|herb|ngo|ai|ev|ip|esg|ipo|mba|r&d|fdi|fta|gdp|ic|it|llm|mri|nfc|od|oda|s&p|sme|uv|x-ray|fbi|sec|lgbt|hr|nft|r&b|oecd|asean|eu|imf|un|uk|us|u\.s\.|m&a|f&b|b2b|b2c|mp|mph|led|lpg|lng|suv|atm|etf|sro)", re.I)

def fix_all_articles(phrase: str) -> str:
    def _repl(m):
        art = m.group(1)
        nxt = m.group(2)
        low = art.lower()
        if low == "a" and re.match(r"^[aeiou]", nxt, re.I) and not _VOWEL_EXC_RE.match(nxt):
            return ("An " if art[0].isupper() else "an ") + nxt
        if low == "an" and re.match(r"^[bcdfghjklmnpqrstvwxyz]", nxt, re.I) and not _CONS_EXC_RE.match(nxt):
            return ("A " if art[0].isupper() else "a ") + nxt
        return m.group(0)
    return re.sub(r"\b(a|an|A|An)\s+([A-Za-z0-9&'-]+)", _repl, phrase)

_VALID_ADJ_RE = re.compile(r"\b(in in-person|for for-profit|on on-site)\b", re.I)
_REP_WORD_RE = re.compile(r"\b([a-z]{2,})\s+\1\b|-([a-z]{3,})\s+\2\b|\b([a-z]{3,})\s+\3-", re.I)
_OXYMORON_RE = re.compile(
    r"\b(intense|severe|acute|chronic|mounting|escalating|soaring|surging|heavy|crushing|punishing|dire|worsening|alarming|relentless)\s+"
    r"(relief|ease|relaxation|respite|calm|stability|normalcy|safety|security|harmony|prosperity|abundance|surplus|parity|equality|clarity|openness|diligence|vigilance|trust|confidence)\b",
    re.I,
)

_PHRASAL_PREP_BUG_RE = re.compile(r"\b(fall short of|keep track of|make use of|take advantage of|lose sight of|run out of|get rid of)\s+(for|of|to|with|from|into|against|on|in)\b", re.I)

def has_echo_or_oxymoron(phrase: str) -> bool:
    cleaned = _VALID_ADJ_RE.sub("", phrase)
    if _REP_WORD_RE.search(cleaned):
        return True
    if _OXYMORON_RE.search(phrase):
        return True
    if _PHRASAL_PREP_BUG_RE.search(phrase):
        return True
    return False

def dedupe_clean(items, forbidden_norm_set):
    out = []
    seen = set(forbidden_norm_set)
    for x in items:
        s = fix_all_articles(re.sub(r"\s+", " ", str(x or "").strip()))
        if not s:
            continue
        if has_echo_or_oxymoron(s):
            continue
        k = normalize_term(s)
        if k in seen:
            continue
        seen.add(k)
        out.append(s)
    return out


def generate_strict_tier2(term: str, pos_label: str):
    pos_low = (pos_label or "").lower()
    # NEVER touch idioms or phrasal verbs
    if "phrasal" in pos_low or "idiom" in pos_low or "thành ngữ" in pos_low or "cố định" in pos_low:
        return [], []

    tokens = term.strip().split()
    if not tokens:
        return [], []

    # Single word match against STRICT_VERBS or STRICT_ADJS
    if len(tokens) == 1:
        w = tokens[0].lower()
        if w in STRICT_ADJS:
            s, a = STRICT_ADJS[w]
            return list(s[:MAX_SYN]), list(a[:MAX_ANT])
        base, form = detect_verb_base_and_form(tokens[0])
        if base:
            s, a = STRICT_VERBS[base]
            return [inflect_verb(x, form) for x in s[:MAX_SYN]], [inflect_verb(x, form) for x in a[:MAX_ANT]]
        return [], []

    # Multi-word verb collocation: ONLY replace token[0] if it's in STRICT_VERBS and token[1] is NOT a particle/clause word
    is_verb_phrase = ("động từ" in pos_low or "verb" in pos_low or not pos_low)
    base0, form0 = detect_verb_base_and_form(tokens[0])
    if base0 and tokens[1].lower() not in PHRASAL_PARTICLES and (is_verb_phrase or form0 == "ing"):
        base, form = base0, form0
        if base:
            s_list, a_list = STRICT_VERBS[base]
            syns = []
            ants = []
            for rep in s_list[:MAX_SYN]:
                inf = inflect_verb(rep, form)
                if tokens[0][0].isupper():
                    inf = inf[0].upper() + inf[1:]
                syns.append(" ".join([inf] + tokens[1:]))
            for rep in a_list[:MAX_ANT]:
                inf = inflect_verb(rep, form)
                if tokens[0][0].isupper():
                    inf = inf[0].upper() + inf[1:]
                ants.append(" ".join([inf] + tokens[1:]))
            return syns, ants

    # Multi-word Noun/Adjective phrase: ONLY replace leading strict adjective (index 0, or index 1 after a/an/the)
    is_np_or_ap = ("danh từ" in pos_low or "tính từ" in pos_low or "noun" in pos_low or "adj" in pos_low or not pos_low)
    if is_np_or_ap:
        start_idx = 1 if tokens[0].lower() in ("a", "an", "the") and len(tokens) > 2 else 0
        w_adj = tokens[start_idx].lower()
        if w_adj in STRICT_ADJS:
            s_list, a_list = STRICT_ADJS[w_adj]
            syns, ants = [], []
            for rep in s_list[:MAX_SYN]:
                new_t = list(tokens)
                new_t[start_idx] = (rep[0].upper() + rep[1:]) if tokens[start_idx][0].isupper() else rep
                if start_idx > 0:
                    new_t[start_idx - 1] = fix_article(new_t[start_idx - 1], new_t[start_idx])
                syns.append(" ".join(new_t))
            for rep in a_list[:MAX_ANT]:
                new_t = list(tokens)
                new_t[start_idx] = (rep[0].upper() + rep[1:]) if tokens[start_idx][0].isupper() else rep
                if start_idx > 0:
                    new_t[start_idx - 1] = fix_article(new_t[start_idx - 1], new_t[start_idx])
                ants.append(" ".join(new_t))
            return syns, ants

        # Also check final monosemous abstract head noun of Noun Phrase
        w_last = tokens[-1].lower()
        if w_last in STRICT_NOUNS:
            s_list, a_list = STRICT_NOUNS[w_last]
            syns = [" ".join(tokens[:-1] + [rep]) for rep in s_list[:MAX_SYN]]
            ants = [" ".join(tokens[:-1] + [rep]) for rep in a_list[:MAX_ANT]]
            return syns, ants

    # Prepositional phrases (e.g., "under stringent regulatory scrutiny", "amid protracted deadlock")
    is_prep = ("giới từ" in pos_low or "prep" in pos_low)
    if is_prep and len(tokens) >= 3:
        idx_mod = 2 if tokens[1].lower() in ("a", "an", "the") and len(tokens) > 3 else 1
        w_mod = tokens[idx_mod].lower()
        if w_mod in STRICT_ADJS:
            s_list, a_list = STRICT_ADJS[w_mod]
            syns, ants = [], []
            for rep in s_list[:MAX_SYN]:
                new_t = list(tokens)
                new_t[idx_mod] = rep
                if idx_mod > 0:
                    new_t[idx_mod - 1] = fix_article(new_t[idx_mod - 1], new_t[idx_mod])
                syns.append(" ".join(new_t))
            for rep in a_list[:MAX_ANT]:
                new_t = list(tokens)
                new_t[idx_mod] = rep
                if idx_mod > 0:
                    new_t[idx_mod - 1] = fix_article(new_t[idx_mod - 1], new_t[idx_mod])
                ants.append(" ".join(new_t))
            return syns, ants
        w_last = tokens[-1].lower()
        if w_last in STRICT_NOUNS:
            s_list, a_list = STRICT_NOUNS[w_last]
            syns = [" ".join(tokens[:-1] + [rep]) for rep in s_list[:MAX_SYN]]
            ants = [" ".join(tokens[:-1] + [rep]) for rep in a_list[:MAX_ANT]]
            return syns, ants

    # Internal strictly-vetted adjective/adverb modifier inside longer academic phrases (zero WordNet)
    if len(tokens) >= 3:
        for idx in range(1, len(tokens) - 1):
            w_mid = tokens[idx].lower()
            if w_mid in STRICT_ADJS:
                s_list, a_list = STRICT_ADJS[w_mid]
                syns, ants = [], []
                for rep in s_list[:MAX_SYN]:
                    new_t = list(tokens)
                    new_t[idx] = rep
                    new_t[idx - 1] = fix_article(new_t[idx - 1], new_t[idx])
                    syns.append(" ".join(new_t))
                for rep in a_list[:MAX_ANT]:
                    new_t = list(tokens)
                    new_t[idx] = rep
                    new_t[idx - 1] = fix_article(new_t[idx - 1], new_t[idx])
                    ants.append(" ".join(new_t))
                return syns, ants
        w_last = tokens[-1].lower()
        if w_last in STRICT_NOUNS:
            s_list, a_list = STRICT_NOUNS[w_last]
            syns = [" ".join(tokens[:-1] + [rep]) for rep in s_list[:MAX_SYN]]
            ants = [" ".join(tokens[:-1] + [rep]) for rep in a_list[:MAX_ANT]]
            return syns, ants

    return [], []


def main():
    rel_bank = json.loads(REL_DATA_PATH.read_text(encoding="utf-8")).get("entries", {})
    tier1_by_id = {}
    for bp in (TIER1_PATH, TIER2_MANUAL_PATH):
        if bp.exists():
            for line in bp.read_text(encoding="utf-8").splitlines():
                if line.strip():
                    obj = json.loads(line)
                    tier1_by_id[obj["cardId"]] = obj

    all_cards = []
    for s_idx in range(64):
        shard_obj = json.loads((DETAILS_DIR / f"{s_idx}.json").read_text(encoding="utf-8"))
        for key, entry in shard_obj.items():
            for sense in entry.get("senses", []):
                all_cards.append({
                    "cardId": sense["cardId"],
                    "term": sense["term"],
                    "key": key,
                    "pos": sense.get("pos", ""),
                    "label": sense.get("label", ""),
                })

    shards = [{} for _ in range(SHARDS)]
    stats = Counter()
    populated_samples = []

    for card in all_cards:
        cid = card["cardId"]
        term = card["term"]
        key = card["key"]
        pos = card["pos"]

        source = "empty"
        syns, ants = [], []
        lbl_low = (card.get("label") or "").lower()
        pos_low = (pos or "").lower()
        if "idiom" in lbl_low or "thành ngữ" in lbl_low or "idiom" in pos_low or "thành ngữ" in pos_low:
            shard_id = fnv1a32(key) % SHARDS
            shards[shard_id]["card:" + cid] = {"s": [], "a": []}
            stats["total"] += 1
            stats["source:idiom-skipped"] += 1
            continue

        if cid in tier1_by_id:
            source = "tier1-curated"
            syns = list(tier1_by_id[cid].get("synonyms", []))
            ants = list(tier1_by_id[cid].get("antonyms", []))
        elif key in rel_bank and rel_bank[key].get("method") == "verified":
            source = "relations-verified"
            syns = list(rel_bank[key].get("synonyms", []))
            ants = list(rel_bank[key].get("antonyms", []))
        else:
            syns, ants = generate_strict_tier2(term, pos)
            if syns or ants:
                source = "tier2-strict-ielts"

        syns = dedupe_clean(syns, {key})[:MAX_SYN]
        ants = dedupe_clean(ants, {key} | {normalize_term(x) for x in syns})[:MAX_ANT]

        shard_id = fnv1a32(key) % SHARDS
        shards[shard_id]["card:" + cid] = {"s": syns, "a": ants}

        stats["total"] += 1
        stats[f"source:{source}"] += 1
        if syns:
            stats["with_syn"] += 1
        if len(syns) == 4:
            stats["syn_4"] += 1
        if ants:
            stats["with_ant"] += 1
        if len(ants) == 4:
            stats["ant_4"] += 1
        if source == "tier2-strict-ielts" and len(populated_samples) < 40 and (stats["source:tier2-strict-ielts"] % 250 == 1):
            populated_samples.append({"id": cid, "term": term, "s": syns, "a": ants})

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    total_bytes = 0
    for i in range(SHARDS):
        raw = json.dumps(shards[i], ensure_ascii=False, separators=(",", ":"))
        (OUT_DIR / f"{i}.json").write_text(raw, encoding="utf-8")
        total_bytes += len(raw.encode("utf-8"))

    audit = {
        "totalCards": stats["total"],
        "shards": SHARDS,
        "totalBytes": total_bytes,
        "avgShardKb": round(total_bytes / SHARDS / 1024, 1),
        "coverage": {
            "totalPopulated": stats["source:tier1-curated"] + stats["source:relations-verified"] + stats["source:tier2-strict-ielts"],
            "tier1Curated": stats["source:tier1-curated"],
            "relationsVerified": stats["source:relations-verified"],
            "tier2StrictIelts": stats["source:tier2-strict-ielts"],
            "cleanlyEmpty": stats["source:empty"],
            "withSynonyms": stats["with_syn"],
            "with4Synonyms": stats["syn_4"],
            "withAntonyms": stats["with_ant"],
            "with4Antonyms": stats["ant_4"],
        },
        "tier2Samples": populated_samples[:25],
    }
    AUDIT_PATH.write_text(json.dumps(audit, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(audit, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
