export type SubscriptionTier = "free" | "pro" | "premium";
export type ResumeTemplate = { id:string; name:string; category:string; description:string; accent:string; minTier:SubscriptionTier; featured?:boolean; atsFriendly?:boolean };
export const TIER_RANK:Record<SubscriptionTier,number>={free:0,pro:1,premium:2};
export const templates:ResumeTemplate[]=[
{id:"atlas",name:"Atlas",category:"Professional",description:"A confident, clean layout built for modern teams.",accent:"#147d78",minTier:"free",featured:true,atsFriendly:true},
{id:"meridian",name:"Meridian",category:"Executive",description:"A refined format for leadership and senior roles.",accent:"#263b59",minTier:"free",atsFriendly:true},
{id:"vertex",name:"Vertex",category:"Technical",description:"Skills and projects take the spotlight.",accent:"#6554a4",minTier:"free",featured:true,atsFriendly:true},
{id:"folio",name:"Folio",category:"Modern",description:"Contemporary typography with a strong visual rhythm.",accent:"#b56b3e",minTier:"free"},
{id:"mono",name:"Mono",category:"Minimal",description:"A distraction-free ATS-conscious classic.",accent:"#414b58",minTier:"free",atsFriendly:true},
{id:"column",name:"Column",category:"Creative",description:"A balanced sidebar for creative professionals.",accent:"#2875a7",minTier:"free"},
{id:"nova",name:"Nova",category:"Modern",description:"A bold editorial header with crisp modular sections.",accent:"#5b5bd6",minTier:"pro",featured:true},
{id:"horizon",name:"Horizon",category:"Professional",description:"A calm spacious layout with a modern teal identity.",accent:"#087f8c",minTier:"pro",featured:true},
{id:"slate",name:"Slate",category:"Executive",description:"A premium monochrome design for experienced specialists.",accent:"#344256",minTier:"pro"},
{id:"swiss",name:"Swiss",category:"Minimal",description:"Swiss-inspired grid, typography and disciplined whitespace.",accent:"#20252d",minTier:"pro",atsFriendly:true},
{id:"elevate",name:"Elevate",category:"Professional",description:"A crisp corporate layout with strong hierarchy.",accent:"#2864a5",minTier:"pro",atsFriendly:true},
{id:"techpro",name:"TechPro",category:"Technical",description:"A structured format for engineering and technology roles.",accent:"#164e75",minTier:"pro",atsFriendly:true},
{id:"editorial",name:"Editorial",category:"Modern",description:"Magazine-inspired typography and refined spacing.",accent:"#a17d55",minTier:"pro"},
{id:"verdant",name:"Verdant",category:"Modern",description:"A calm green identity with modular content blocks.",accent:"#32745c",minTier:"pro"},
{id:"clarity",name:"Clarity",category:"Minimal",description:"A clean single-column layout designed for parsing.",accent:"#526170",minTier:"pro",atsFriendly:true},
{id:"monarch",name:"Monarch",category:"Executive",description:"An executive layout with restrained gold details.",accent:"#b08b4c",minTier:"premium"},
{id:"prestige",name:"Prestige",category:"Executive",description:"A confident monochrome format for senior leadership.",accent:"#30343b",minTier:"premium"},
{id:"canvas",name:"Canvas",category:"Creative",description:"A portfolio-led layout for visual and creative careers.",accent:"#d56a43",minTier:"premium"},
{id:"global",name:"Global",category:"International",description:"A globally minded CV with international conventions.",accent:"#256b91",minTier:"premium",atsFriendly:true},
{id:"vogue",name:"Vogue",category:"Modern",description:"An elegant editorial format with expressive typography.",accent:"#873e55",minTier:"premium"},
{id:"prism",name:"Prism",category:"Creative",description:"A bold contemporary composition with geometric accents.",accent:"#6959b7",minTier:"premium"},
{id:"sterling",name:"Sterling",category:"Executive",description:"A polished finance and management CV layout.",accent:"#25445c",minTier:"premium",atsFriendly:true},
{id:"scholar",name:"Scholar",category:"Academic",description:"A structured academic CV for research and education.",accent:"#426b60",minTier:"premium",atsFriendly:true},
{id:"impact",name:"Impact",category:"Professional",description:"A results-first layout for experienced professionals.",accent:"#a3483f",minTier:"premium",atsFriendly:true}
];
export function canUseTemplate(tier:SubscriptionTier,template:ResumeTemplate):boolean{return TIER_RANK[tier]>=TIER_RANK[template.minTier];}
