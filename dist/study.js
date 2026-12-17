'use strict';
// Reviewed in Terac on 2026-12-15. There is no fixed closing date in the listing.
// Turn off the placement and both outbound links together if the study closes.
const portingStudy=Object.freeze({
  active:true,
  countries:new Set(['United States','United Kingdom','Canada','Germany','France','Australia','Japan','South Korea','Sweden','Poland','Spain','Netherlands','Brazil','India','Mexico','Italy','Ireland','New Zealand','Singapore','Philippines','Indonesia','Malaysia','Vietnam','Thailand','Taiwan','Hong Kong','Ukraine','Portugal','Argentina','Chile','Colombia','Peru','Romania','Hungary','Greece','Bulgaria','Serbia','Croatia','Slovakia','Slovenia','Lithuania','Latvia','Estonia','Finland','Denmark','Norway','Belgium','Switzerland','Austria','Israel','United Arab Emirates','South Africa','Nigeria','Kenya','Egypt','Pakistan','Bangladesh','Sri Lanka','Türkiye','Czech Republic']),
  keywords:'terac paid research study interview remote one time game developers gaming indie director designer producer programmer software engineers founder studio cross platform porting tv television streaming pc mobile english games portabilidade jogos brasil brazil united states usa'
});
if(!portingStudy.active){
  document.querySelectorAll('[data-study-live]').forEach(el=>{el.hidden=true;if(el.tagName==='A')el.removeAttribute('href')});
  document.querySelectorAll('[data-study-ended]').forEach(el=>{el.hidden=false});
}
