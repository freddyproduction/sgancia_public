export const CATEGORY_ICON_OPTIONS=[
 {icon:'🧾',label:'Ricevuta'}, {icon:'🍽️',label:'Cibo'}, {icon:'✈️',label:'Viaggio'},
 {icon:'🏠',label:'Casa'}, {icon:'🛒',label:'Spesa'}, {icon:'🎁',label:'Regalo'},
 {icon:'🎉',label:'Svago'}, {icon:'🚗',label:'Auto'}, {icon:'💊',label:'Salute'},
 {icon:'🐾',label:'Animali'}, {icon:'🎓',label:'Studio'}, {icon:'⚽',label:'Sport'},
 {icon:'💡',label:'Utenze'}, {icon:'🧰',label:'Manutenzione'}, {icon:'🌿',label:'Natura'},
] as const

export const DEFAULT_CATEGORY_ICONS:Record<string,string>={
 'Altro':'🧾','Cibo e bevande':'🍽️','Viaggi':'✈️','Casa':'🏠','Spesa':'🛒',
 'Regali':'🎁','Tempo libero':'🎉',
}

export function categoryGlyph(name:string,custom:Record<string,string>={}){
 return custom[name]??DEFAULT_CATEGORY_ICONS[name]??'🧾'
}
