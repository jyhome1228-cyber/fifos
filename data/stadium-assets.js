"use strict";
// FORZA ELEVEN: shared 40-style stadium catalogue and club assignments.
// Capacities/names in the club league data remain authoritative.
(function(root){
 const catalog={
  "STAD-01": {
    "colorFamily": "royalblue-white",
    "tier": "small",
    "suggestedCapacity": 5000,
    "image": "public/assets/stadiums/STAD-01_royalblue-white_small.webp"
  },
  "STAD-02": {
    "colorFamily": "royalblue-white",
    "tier": "medium",
    "suggestedCapacity": 15000,
    "image": "public/assets/stadiums/STAD-02_royalblue-white_medium.webp"
  },
  "STAD-03": {
    "colorFamily": "royalblue-white",
    "tier": "large",
    "suggestedCapacity": 30000,
    "image": "public/assets/stadiums/STAD-03_royalblue-white_large.webp"
  },
  "STAD-04": {
    "colorFamily": "royalblue-white",
    "tier": "elite",
    "suggestedCapacity": 60000,
    "image": "public/assets/stadiums/STAD-04_royalblue-white_elite.webp"
  },
  "STAD-05": {
    "colorFamily": "red-white",
    "tier": "small",
    "suggestedCapacity": 5000,
    "image": "public/assets/stadiums/STAD-05_red-white_small.webp"
  },
  "STAD-06": {
    "colorFamily": "red-white",
    "tier": "medium",
    "suggestedCapacity": 15000,
    "image": "public/assets/stadiums/STAD-06_red-white_medium.webp"
  },
  "STAD-07": {
    "colorFamily": "red-white",
    "tier": "large",
    "suggestedCapacity": 30000,
    "image": "public/assets/stadiums/STAD-07_red-white_large.webp"
  },
  "STAD-08": {
    "colorFamily": "red-white",
    "tier": "elite",
    "suggestedCapacity": 60000,
    "image": "public/assets/stadiums/STAD-08_red-white_elite.webp"
  },
  "STAD-09": {
    "colorFamily": "forest-ivory",
    "tier": "small",
    "suggestedCapacity": 5000,
    "image": "public/assets/stadiums/STAD-09_forest-ivory_small.webp"
  },
  "STAD-10": {
    "colorFamily": "forest-ivory",
    "tier": "medium",
    "suggestedCapacity": 15000,
    "image": "public/assets/stadiums/STAD-10_forest-ivory_medium.webp"
  },
  "STAD-11": {
    "colorFamily": "forest-ivory",
    "tier": "large",
    "suggestedCapacity": 30000,
    "image": "public/assets/stadiums/STAD-11_forest-ivory_large.webp"
  },
  "STAD-12": {
    "colorFamily": "forest-ivory",
    "tier": "elite",
    "suggestedCapacity": 60000,
    "image": "public/assets/stadiums/STAD-12_forest-ivory_elite.webp"
  },
  "STAD-13": {
    "colorFamily": "navy-gold",
    "tier": "small",
    "suggestedCapacity": 5000,
    "image": "public/assets/stadiums/STAD-13_navy-gold_small.webp"
  },
  "STAD-14": {
    "colorFamily": "navy-gold",
    "tier": "medium",
    "suggestedCapacity": 15000,
    "image": "public/assets/stadiums/STAD-14_navy-gold_medium.webp"
  },
  "STAD-15": {
    "colorFamily": "navy-gold",
    "tier": "large",
    "suggestedCapacity": 30000,
    "image": "public/assets/stadiums/STAD-15_navy-gold_large.webp"
  },
  "STAD-16": {
    "colorFamily": "navy-gold",
    "tier": "elite",
    "suggestedCapacity": 60000,
    "image": "public/assets/stadiums/STAD-16_navy-gold_elite.webp"
  },
  "STAD-17": {
    "colorFamily": "black-white",
    "tier": "small",
    "suggestedCapacity": 5000,
    "image": "public/assets/stadiums/STAD-17_black-white_small.webp"
  },
  "STAD-18": {
    "colorFamily": "black-white",
    "tier": "medium",
    "suggestedCapacity": 15000,
    "image": "public/assets/stadiums/STAD-18_black-white_medium.webp"
  },
  "STAD-19": {
    "colorFamily": "black-white",
    "tier": "large",
    "suggestedCapacity": 30000,
    "image": "public/assets/stadiums/STAD-19_black-white_large.webp"
  },
  "STAD-20": {
    "colorFamily": "black-white",
    "tier": "elite",
    "suggestedCapacity": 60000,
    "image": "public/assets/stadiums/STAD-20_black-white_elite.webp"
  },
  "STAD-21": {
    "colorFamily": "burgundy-gold",
    "tier": "small",
    "suggestedCapacity": 5000,
    "image": "public/assets/stadiums/STAD-21_burgundy-gold_small.webp"
  },
  "STAD-22": {
    "colorFamily": "burgundy-gold",
    "tier": "medium",
    "suggestedCapacity": 15000,
    "image": "public/assets/stadiums/STAD-22_burgundy-gold_medium.webp"
  },
  "STAD-23": {
    "colorFamily": "burgundy-gold",
    "tier": "large",
    "suggestedCapacity": 30000,
    "image": "public/assets/stadiums/STAD-23_burgundy-gold_large.webp"
  },
  "STAD-24": {
    "colorFamily": "burgundy-gold",
    "tier": "elite",
    "suggestedCapacity": 60000,
    "image": "public/assets/stadiums/STAD-24_burgundy-gold_elite.webp"
  },
  "STAD-25": {
    "colorFamily": "yellow-graphite",
    "tier": "small",
    "suggestedCapacity": 5000,
    "image": "public/assets/stadiums/STAD-25_yellow-graphite_small.webp"
  },
  "STAD-26": {
    "colorFamily": "yellow-graphite",
    "tier": "medium",
    "suggestedCapacity": 15000,
    "image": "public/assets/stadiums/STAD-26_yellow-graphite_medium.webp"
  },
  "STAD-27": {
    "colorFamily": "yellow-graphite",
    "tier": "large",
    "suggestedCapacity": 30000,
    "image": "public/assets/stadiums/STAD-27_yellow-graphite_large.webp"
  },
  "STAD-28": {
    "colorFamily": "yellow-graphite",
    "tier": "elite",
    "suggestedCapacity": 60000,
    "image": "public/assets/stadiums/STAD-28_yellow-graphite_elite.webp"
  },
  "STAD-29": {
    "colorFamily": "skyblue-white",
    "tier": "small",
    "suggestedCapacity": 5000,
    "image": "public/assets/stadiums/STAD-29_skyblue-white_small.webp"
  },
  "STAD-30": {
    "colorFamily": "skyblue-white",
    "tier": "medium",
    "suggestedCapacity": 15000,
    "image": "public/assets/stadiums/STAD-30_skyblue-white_medium.webp"
  },
  "STAD-31": {
    "colorFamily": "skyblue-white",
    "tier": "large",
    "suggestedCapacity": 30000,
    "image": "public/assets/stadiums/STAD-31_skyblue-white_large.webp"
  },
  "STAD-32": {
    "colorFamily": "skyblue-white",
    "tier": "elite",
    "suggestedCapacity": 60000,
    "image": "public/assets/stadiums/STAD-32_skyblue-white_elite.webp"
  },
  "STAD-33": {
    "colorFamily": "orange-charcoal",
    "tier": "small",
    "suggestedCapacity": 5000,
    "image": "public/assets/stadiums/STAD-33_orange-charcoal_small.webp"
  },
  "STAD-34": {
    "colorFamily": "orange-charcoal",
    "tier": "medium",
    "suggestedCapacity": 15000,
    "image": "public/assets/stadiums/STAD-34_orange-charcoal_medium.webp"
  },
  "STAD-35": {
    "colorFamily": "orange-charcoal",
    "tier": "large",
    "suggestedCapacity": 30000,
    "image": "public/assets/stadiums/STAD-35_orange-charcoal_large.webp"
  },
  "STAD-36": {
    "colorFamily": "orange-charcoal",
    "tier": "elite",
    "suggestedCapacity": 60000,
    "image": "public/assets/stadiums/STAD-36_orange-charcoal_elite.webp"
  },
  "STAD-37": {
    "colorFamily": "violet-white",
    "tier": "small",
    "suggestedCapacity": 5000,
    "image": "public/assets/stadiums/STAD-37_violet-white_small.webp"
  },
  "STAD-38": {
    "colorFamily": "violet-white",
    "tier": "medium",
    "suggestedCapacity": 15000,
    "image": "public/assets/stadiums/STAD-38_violet-white_medium.webp"
  },
  "STAD-39": {
    "colorFamily": "violet-white",
    "tier": "large",
    "suggestedCapacity": 30000,
    "image": "public/assets/stadiums/STAD-39_violet-white_large.webp"
  },
  "STAD-40": {
    "colorFamily": "violet-white",
    "tier": "elite",
    "suggestedCapacity": 60000,
    "image": "public/assets/stadiums/STAD-40_violet-white_elite.webp"
  }
};
 const byClub={
  "ENG1": {"ENG1-A":"STAD-08","ENG1-B":"STAD-03","ENG1-C":"STAD-19","ENG1-D":"STAD-11","ENG1-E":"STAD-26","ENG1-F":"STAD-23","ENG1-G":"STAD-32","ENG1-H":"STAD-16","ENG1-I":"STAD-19","ENG1-J":"STAD-39","ENG1-K":"STAD-19","ENG1-L":"STAD-34","ENG1-M":"STAD-11","ENG1-N":"STAD-07","ENG1-O":"STAD-10","ENG1-P":"STAD-15","ENG1-Q":"STAD-31","ENG1-R":"STAD-23","ENG1-S":"STAD-27","ENG1-T":"STAD-19"},
  "ENG2": {"ENG2-A":"STAD-07","ENG2-B":"STAD-15","ENG2-C":"STAD-34","ENG2-D":"STAD-15","ENG2-E":"STAD-10","ENG2-F":"STAD-23","ENG2-G":"STAD-19","ENG2-H":"STAD-02","ENG2-I":"STAD-07","ENG2-J":"STAD-27","ENG2-K":"STAD-06","ENG2-L":"STAD-15","ENG2-M":"STAD-31","ENG2-N":"STAD-06","ENG2-O":"STAD-27","ENG2-P":"STAD-34","ENG2-Q":"STAD-10","ENG2-R":"STAD-02","ENG2-S":"STAD-03","ENG2-T":"STAD-30","ENG2-U":"STAD-06","ENG2-V":"STAD-10","ENG2-W":"STAD-23","ENG2-X":"STAD-38"},
  "ENG3": {"ENG3-A":"STAD-06","ENG3-B":"STAD-18","ENG3-C":"STAD-02","ENG3-D":"STAD-34","ENG3-E":"STAD-10","ENG3-F":"STAD-22","ENG3-G":"STAD-14","ENG3-H":"STAD-18","ENG3-I":"STAD-25","ENG3-J":"STAD-34","ENG3-K":"STAD-22","ENG3-L":"STAD-06","ENG3-M":"STAD-02","ENG3-N":"STAD-02","ENG3-O":"STAD-14","ENG3-P":"STAD-10","ENG3-Q":"STAD-14","ENG3-R":"STAD-18"},
  "ENG4": {"ENG4-A":"STAD-25","ENG4-B":"STAD-06","ENG4-C":"STAD-09","ENG4-D":"STAD-17","ENG4-E":"STAD-01","ENG4-F":"STAD-17","ENG4-G":"STAD-26","ENG4-H":"STAD-14","ENG4-I":"STAD-33","ENG4-J":"STAD-09","ENG4-K":"STAD-02","ENG4-L":"STAD-29","ENG4-M":"STAD-14","ENG4-N":"STAD-26","ENG4-O":"STAD-21","ENG4-P":"STAD-09","ENG4-Q":"STAD-13","ENG4-R":"STAD-05"},
  "GER1": {"GER1-A":"STAD-08","GER1-B":"STAD-16","GER1-C":"STAD-20","GER1-D":"STAD-28","GER1-E":"STAD-08","GER1-F":"STAD-20","GER1-G":"STAD-08","GER1-H":"STAD-11","GER1-I":"STAD-27","GER1-J":"STAD-23","GER1-K":"STAD-07","GER1-L":"STAD-07","GER1-M":"STAD-07","GER1-N":"STAD-03","GER1-O":"STAD-23","GER1-P":"STAD-11","GER1-Q":"STAD-03","GER1-R":"STAD-03"},
  "GER2": {"GER2-A":"STAD-02","GER2-B":"STAD-10","GER2-C":"STAD-03","GER2-D":"STAD-06","GER2-E":"STAD-30","GER2-F":"STAD-06","GER2-G":"STAD-10","GER2-H":"STAD-14","GER2-I":"STAD-03","GER2-J":"STAD-10","GER2-K":"STAD-03","GER2-L":"STAD-07","GER2-M":"STAD-27","GER2-N":"STAD-02","GER2-O":"STAD-07","GER2-P":"STAD-06","GER2-Q":"STAD-18","GER2-R":"STAD-02"},
  "FRA1": {"FRA1-A":"STAD-16","FRA1-B":"STAD-32","FRA1-C":"STAD-08","FRA1-D":"STAD-07","FRA1-E":"STAD-27","FRA1-F":"STAD-23","FRA1-G":"STAD-03","FRA1-H":"STAD-07","FRA1-I":"STAD-03","FRA1-J":"STAD-15","FRA1-K":"STAD-07","FRA1-L":"STAD-11","FRA1-M":"STAD-35","FRA1-N":"STAD-07","FRA1-O":"STAD-06","FRA1-P":"STAD-27","FRA1-Q":"STAD-23","FRA1-R":"STAD-06"},
  "FRA2": {"FRA2-A":"STAD-02","FRA2-B":"STAD-06","FRA2-C":"STAD-18","FRA2-D":"STAD-02","FRA2-E":"STAD-26","FRA2-F":"STAD-02","FRA2-G":"STAD-26","FRA2-H":"STAD-14","FRA2-I":"STAD-34","FRA2-J":"STAD-06","FRA2-K":"STAD-06","FRA2-L":"STAD-26","FRA2-M":"STAD-06","FRA2-N":"STAD-02","FRA2-O":"STAD-26","FRA2-P":"STAD-26","FRA2-Q":"STAD-06","FRA2-R":"STAD-25"},
  "ITA1": {"ITA1-A":"STAD-16","ITA1-B":"STAD-08","ITA1-C":"STAD-24","ITA1-D":"STAD-04","ITA1-E":"STAD-24","ITA1-F":"STAD-32","ITA1-G":"STAD-23","ITA1-H":"STAD-15","ITA1-I":"STAD-07","ITA1-J":"STAD-03","ITA1-K":"STAD-27","ITA1-L":"STAD-10","ITA1-M":"STAD-27","ITA1-N":"STAD-19","ITA1-O":"STAD-23","ITA1-P":"STAD-07","ITA1-Q":"STAD-19","ITA1-R":"STAD-27","ITA1-S":"STAD-03","ITA1-T":"STAD-23"},
  "ITA2": {"ITA2-A":"STAD-15","ITA2-B":"STAD-02","ITA2-C":"STAD-06","ITA2-D":"STAD-30","ITA2-E":"STAD-06","ITA2-F":"STAD-26","ITA2-G":"STAD-22","ITA2-H":"STAD-30","ITA2-I":"STAD-18","ITA2-J":"STAD-06","ITA2-K":"STAD-06","ITA2-L":"STAD-18","ITA2-M":"STAD-22","ITA2-N":"STAD-06","ITA2-O":"STAD-10","ITA2-P":"STAD-30"},
  "ESP1": {"ESP1-A":"STAD-20","ESP1-B":"STAD-08","ESP1-C":"STAD-16","ESP1-D":"STAD-31","ESP1-E":"STAD-36","ESP1-F":"STAD-08","ESP1-G":"STAD-11","ESP1-H":"STAD-08","ESP1-I":"STAD-31","ESP1-J":"STAD-31","ESP1-K":"STAD-03","ESP1-L":"STAD-19","ESP1-M":"STAD-31","ESP1-N":"STAD-03","ESP1-O":"STAD-39","ESP1-P":"STAD-07","ESP1-Q":"STAD-27","ESP1-R":"STAD-23","ESP1-S":"STAD-06","ESP1-T":"STAD-07"},
  "ESP2": {"ESP2-A":"STAD-02","ESP2-B":"STAD-06","ESP2-C":"STAD-06","ESP2-D":"STAD-02","ESP2-E":"STAD-18","ESP2-F":"STAD-10","ESP2-G":"STAD-07","ESP2-H":"STAD-18","ESP2-I":"STAD-06","ESP2-J":"STAD-10","ESP2-K":"STAD-26","ESP2-L":"STAD-02","ESP2-M":"STAD-07","ESP2-N":"STAD-02","ESP2-O":"STAD-10","ESP2-P":"STAD-18","ESP2-Q":"STAD-18","ESP2-R":"STAD-18"}
 };
 // Special competitions use the same shared color/capacity catalogue.
 // Choose elite venues for every 60k+ club; IDs also work before roster materialization.
 byClub.LEGENDARY={"LEG-01":"STAD-16","LEG-02":"STAD-24","LEG-03":"STAD-20","LEG-04":"STAD-36","LEG-05":"STAD-12","LEG-06":"STAD-20","LEG-07":"STAD-04","LEG-08":"STAD-24","LEG-09":"STAD-20","LEG-10":"STAD-04","LEG-11":"STAD-08","LEG-12":"STAD-12","LEG-13":"STAD-16","LEG-14":"STAD-08","LEG-15":"STAD-40"};
 byClub.STAR_CHALLENGER={"SC-01":"STAD-16","SC-02":"STAD-24","SC-03":"STAD-28","SC-04":"STAD-12","SC-05":"STAD-04","SC-06":"STAD-36","SC-07":"STAD-24","SC-08":"STAD-40","SC-09":"STAD-12","SC-10":"STAD-32","SC-11":"STAD-08","SC-12":"STAD-16","SC-13":"STAD-28","SC-14":"STAD-32","SC-15":"STAD-20"};
 const assignments=Object.freeze(Object.assign({},...Object.values(byClub)));
 Object.values(catalog).forEach(Object.freeze);Object.freeze(catalog);
 function resolve(club){const id=club?.id;if(typeof id==="string"&&Object.hasOwn(assignments,id))return catalog[assignments[id]];return typeof id==="string"&&Object.hasOwn(catalog,club?.stadium?.assetId)?catalog[club.stadium.assetId]:null;}
 root.FORZAStadiums=Object.freeze({catalog,assignments,resolve});
})(globalThis);
