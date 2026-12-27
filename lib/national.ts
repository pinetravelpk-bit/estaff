// Content for nationwide city, city-role and city-area pages.
// Every paragraph mixes role facts with the city's own data (province, areas,
// climate, languages, economy, local note), and sentence patterns rotate by a
// stable hash so neighbouring pages do not read the same.
import {careServices,type CareService} from './home-care';
import {type City,provinces,slugify,nearbyCities} from './pakistan';

export const hash=(s:string)=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return Math.abs(h);};
export const pick=<T,>(seed:string,list:T[])=>list[hash(seed)%list.length];
const lc=(s:string)=>s.charAt(0).toLowerCase()+s.slice(1);
const cap=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);

export const listOf=(a:string[],n=5)=>{const x=a.slice(0,n);return x.length<2?x.join(''):x.slice(0,-1).join(', ')+' and '+x[x.length-1];};
// "Model Town Sialkot" → "Model Town" when the city is already named in the sentence.
export const shortArea=(area:string,city:string)=>area.endsWith(' '+city)&&area.length>city.length+1?area.slice(0,-city.length-1):area;

// Phone line and salary ranges come from settings (server only), so pages pass them in.
export type LiveFacts={contact:string;pay:(role:string)=>string};

export type RoleInfo={slug:string;one:string;person:string;article:string;agency:string;variants:string[];roman:string[];docs:string;outdoor:boolean;care:boolean;kitchen:boolean;child:boolean;duties:string[];hours:string;choose:string;cost:string};
export const roleInfo:Record<string,RoleInfo>={
  'cooks-chefs':{slug:'cooks-chefs',one:'cook',person:'home cook',article:'a',agency:'Cook agency',variants:['home cook service','family cook','chef placement','private chef service','live-in cook','part-time cook','full-time cook'],roman:['bawarchi','khansama','ghar ka cook'],docs:'CNIC, references from previous households or restaurants, and a medical fitness note if the family asks for one',outdoor:false,care:false,kitchen:true,child:false,duties:['breakfast, lunch and dinner for an agreed number of people','menu planning and a weekly grocery list','kitchen cleaning, food storage and hygiene','extra cooking for guests by prior agreement'],hours:'Fix the start time around breakfast and the finish time after dinner clean-up, with a rest break between lunch and the evening meal.',choose:'Ask candidates to cook two or three dishes your family eats every week, and judge hygiene, taste and timing the same way for each person.',cost:'a cook’s salary depends on cuisine range, family size, live-in or live-out arrangement and whether shopping and baking are included'},
  'drivers':{slug:'drivers',one:'driver',person:'family driver',article:'a',agency:'Driver agency',variants:['personal driver service','family driver','chauffeur service','driver placement','live-in driver','part-time driver','full-time driver'],roman:['ghar ka driver','family driver chahiye'],docs:'CNIC, a valid driving licence for the vehicle type, references from previous employers and, ideally, a police character certificate',outdoor:true,care:false,kitchen:false,child:false,duties:['school, office and family runs on agreed routes','basic vehicle care, fuel and maintenance reminders','waiting time and late-evening trips by agreement','a log of fuel and expenses if the family wants one'],hours:'Write down the regular routes and times, then agree how waiting time, late returns and out-of-city trips are handled and paid.',choose:'Take a supervised test drive on your real routes, check licence category and expiry, and call previous employers about punctuality.',cost:'a driver’s salary depends on daily hours, out-of-city travel, night duty and whether the driver lives in'},
  'maids-housekeepers':{slug:'maids-housekeepers',one:'maid',person:'housemaid',article:'a',agency:'Maid agency',variants:['housemaid service','housekeeper agency','domestic maid service','cleaning maid','live-in maid','part-time maid','full-time maid'],roman:['kam wali','maid chahiye','ghar ki safai wali'],docs:'CNIC, references from previous households and a police character certificate where she will have access to the whole home',outdoor:false,care:false,kitchen:false,child:false,duties:['daily sweeping, mopping and dusting room by room','laundry, ironing and folding','bathroom and kitchen cleaning','weekly deep-cleaning tasks on a set day'],hours:'Agree which rooms are cleaned daily and which weekly, set a finish time, and keep cooking or childcare separate unless they are part of the brief.',choose:'Walk the candidate through the home, explain the daily list and ask how she would order the work; check references for honesty and reliability.',cost:'a maid’s salary depends on home size, laundry and ironing load, live-in or part-time hours and any cooking added to cleaning'},
  'nannies-babysitters':{slug:'nannies-babysitters',one:'nanny',person:'nanny',article:'a',agency:'Nanny agency',variants:['babysitter service','childcare staff agency','nanny placement','babysitting services','live-in nanny','part-time nanny','full-time nanny'],roman:['bachon ki nanny','bachon ki dekh bhal'],docs:'CNIC, references from families with children of a similar age and a police character certificate',outdoor:false,care:false,kitchen:false,child:true,duties:['feeding, bathing and nap routines for each child','school pick-up and homework support where agreed','safe play and supervision at home and outside','a short daily update to parents'],hours:'Match hours to the children’s routine, set who is responsible during school hours, and agree evening and weekend care separately.',choose:'Let the candidate spend supervised time with the children, ask how they would handle common situations, and speak to previous families directly.',cost:'a nanny’s salary depends on the number and ages of children, live-in arrangement, overnight care and travel with the family'},
  'care-attendants':{slug:'care-attendants',one:'care attendant',person:'elderly care attendant',article:'an',agency:'Elderly care attendant service',variants:['patient attendant service','home care attendant','elderly caregiver','non-medical home care','live-in elderly care attendant','part-time care attendant','full-time care attendant'],roman:['buzurgon ki dekh bhal','patient attendant chahiye'],docs:'CNIC, references from previous care placements and any caregiver training certificates',outdoor:false,care:true,kitchen:false,child:false,duties:['help with walking, bathing, dressing and toileting','reminding about medicines as prescribed by the doctor','companionship, light meals and keeping the room clean','telling the family quickly about any change in condition'],hours:'Decide on day care, night care or 24-hour live-in support, and plan rest and relief so the attendant is alert when needed.',choose:'Introduce the candidate to the person being cared for, describe a normal day honestly, and check they are comfortable with lifting and personal care.',cost:'a care attendant’s salary depends on day or night shifts, the level of mobility support needed and whether care is live-in'},
  'home-nurses':{slug:'home-nurses',one:'home nurse',person:'home nurse',article:'a',agency:'Home nursing service',variants:['home nurse agency','nurse at home','private home nurse','home nursing care','live-in home nurse','part-time home nurse','full-time home nurse'],roman:['ghar par nurse','home nurse chahiye'],docs:'CNIC, a nursing qualification and registration with the Pakistan Nursing and Midwifery Council where the role involves clinical nursing, plus references',outdoor:false,care:true,kitchen:false,child:false,duties:['clinical care set out by the treating doctor','medicine administration, vitals and wound care where qualified','keeping a simple care record for the family and doctor','escalating to the doctor or hospital when needed'],hours:'Agree shift length with the doctor’s care plan in mind, and plan handover notes between day and night nurses.',choose:'Check the nursing qualification and registration, ask about similar patients cared for, and involve the treating doctor in setting the scope.',cost:'a home nurse’s fee depends on qualification, clinical tasks, shift length and whether care is day, night or round the clock'},
  'gardeners':{slug:'gardeners',one:'gardener',person:'gardener',article:'a',agency:'Gardener service',variants:['gardener agency','home gardener','gardening staff','residential gardener','live-in gardener','part-time gardener','full-time gardener'],roman:['mali chahiye','ghar ka mali'],docs:'CNIC and references from homes or institutions where they kept gardens',outdoor:true,care:false,kitchen:false,child:false,duties:['lawn mowing, watering and edging','planting, pruning and seasonal beds','pots, terrace and kitchen-garden care','keeping tools and the garden area tidy'],hours:'Set visits or daily hours around the coolest part of the day, and agree who buys plants, seeds and fertiliser.',choose:'Show the candidate your garden, ask what they would do this season, and visit a garden they currently look after if possible.',cost:'a gardener’s pay depends on garden size, daily or weekly visits and whether they also handle other outdoor work'},
  'watchmen-caretakers':{slug:'watchmen-caretakers',one:'caretaker',person:'house caretaker',article:'a',agency:'House caretaker service',variants:['residential caretaker','watchman service','property caretaker','home watchman','live-in caretaker','part-time watchman','full-time chowkidar'],roman:['chowkidar chahiye','ghar ka chowkidar'],docs:'CNIC, a police character certificate and references from previous properties',outdoor:true,care:false,kitchen:false,child:false,duties:['gate duty and a log of visitors and deliveries','night rounds and checking locks and lights','looking after an empty house, utilities and minor repairs','informing the owner quickly about any problem'],hours:'Decide on day, night or live-in duty, and agree rest periods so night watch is realistic and not round-the-clock.',choose:'Check identity and police record carefully, ask about previous properties, and agree clear instructions for visitors and emergencies.',cost:'a caretaker’s salary depends on day or night duty, property size, live-in quarters and whether the house is often empty'},
  'domestic-couples':{slug:'domestic-couples',one:'domestic couple',person:'domestic couple',article:'a',agency:'Domestic couple agency',variants:['domestic couple service','household couple placement','live-in domestic couple','couple for household work'],roman:['ghar ke liye couple','domestic couple chahiye'],docs:'CNIC for both partners, a nikah nama if the family requires proof of marriage for shared quarters, and references',outdoor:false,care:false,kitchen:true,child:false,duties:['a shared split of cooking, cleaning, driving or gardening','running the house when the family travels','living in separate staff quarters on the property','each partner’s duties written out separately'],hours:'Write separate duties and hours for each partner, and agree how days off work when both live on the property.',choose:'Meet both partners together and separately, test the key skills of each, and check references for both.',cost:'pay for a couple is usually agreed per person or as a combined package, depending on each partner’s duties and the quarters provided'},
  'personal-attendants':{slug:'personal-attendants',one:'personal attendant',person:'personal attendant',article:'a',agency:'Personal attendant service',variants:['personal care assistant','home personal attendant','daily living support assistant','personal assistance at home','live-in personal attendant','part-time personal attendant'],roman:['dekh bhal karne wala','personal attendant chahiye'],docs:'CNIC, references and any first-aid or caregiving training',outdoor:false,care:true,kitchen:false,child:false,duties:['help with daily living, dressing and moving around','accompanying to appointments, mosque or outings','light meals, errands and keeping things organised','respectful companionship and privacy'],hours:'Match hours to the person’s daily routine, appointments and outings, and plan cover for leave and nights if needed.',choose:'Let the person being supported meet candidates, explain preferences openly, and confirm the candidate is comfortable with personal care.',cost:'pay depends on daily hours, personal care tasks, travel to appointments and whether the attendant lives in'},
};
export const roleSlugs=Object.keys(roleInfo);
export const care=(slug:string)=>careServices.find(s=>s.slug===slug) as CareService;

const climateText:Record<string,{label:string;outdoor:string;care:string;kitchen:string;general:string}>={
  plains:{label:'hot summers and cool, foggy winters',outdoor:'Summer afternoons are hot, so plan outdoor work and long waits in the car for mornings and evenings, and provide water and shade.',care:'Heat in May and June and cold winter nights both affect older people, so agree how the room is kept comfortable and when to call the doctor.',kitchen:'Kitchens get very hot in summer; a fan or exhaust and a sensible break between meals keep a cook working well.',general:'Summer and winter routines differ, so agree how working hours shift with the season.'},
  south:{label:'very hot summers and mild winters',outdoor:'Summer temperatures are extreme, so outdoor duties and car waiting should avoid the midday heat, with water, shade and rest built in.',care:'Extreme summer heat is a real risk for elderly and unwell people; agree cooling, fluids and what to do during power cuts.',kitchen:'Summer kitchens are very hot; plan cooking for cooler hours where possible and allow proper breaks.',general:'Long, very hot summers shape daily routines, so plan the heaviest work for early morning and evening.'},
  coastal:{label:'humid summers and mild winters by the sea',outdoor:'High humidity makes outdoor work tiring, so plan shade, water and breaks, and agree what happens on heavy-rain days.',care:'Humidity and heat waves can be hard on older people, so agree fans or cooling and how to respond to power cuts.',kitchen:'Humidity affects food storage, so agree how groceries are stored and how often the fridge is checked.',general:'Humid weather and monsoon rain can disrupt travel, so agree how late arrivals on rain days are handled.'},
  hills:{label:'mild summers and cold winters, with snow on higher ground',outdoor:'Winter rain and snow on higher ground can make roads slippery, so agree safe driving rules and what outdoor work stops in bad weather.',care:'Cold winters matter for elderly people, so agree how heating is managed safely and how the room stays warm at night.',kitchen:'In winter, gas pressure can drop, so agree a back-up plan for cooking times.',general:'Cold winters change daily routines, so agree heating, warm clothing and travel arrangements for staff.'},
  mountain:{label:'cold winters, often with heavy snow',outdoor:'Snow and ice can close roads, so agree what happens when a driver or caretaker cannot travel, and keep heating and snow clearing in the brief.',care:'Freezing winters are hard on elderly and unwell people; agree safe heating, warm bedding and a plan for emergencies when roads are closed.',kitchen:'Winter gas shortages are common, so agree back-up cooking arrangements and meal timing.',general:'Long winters and summer tourist seasons both change household routines, so plan the year, not just the month.'},
  arid:{label:'very hot, dry summers and cool winters',outdoor:'Dry heat and dust make outdoor work tiring; plan early starts, water, shade and dust-free storage for tools and the car.',care:'Dry heat can quickly dehydrate older people, so agree fluids, cooling and how the attendant raises concerns.',kitchen:'Dust and heat affect food storage, so agree how the kitchen and stores are kept covered and clean.',general:'Dusty, very hot summers shape working hours, so agree an early start and a midday break.'},
};

export const cityLabel=(c:City)=>`${c.name}, ${provinces[c.province].name}`;
export const cityRolePath=(c:City,role:string)=>`/areas/${c.slug}/${role}`;
export const cityAreaPath=(c:City,area:string)=>`/areas/${c.slug}/${slugify(area)}`;

// ---------- City hub ----------
export function cityHubContent(c:City,live:LiveFacts){
  const p=provinces[c.province].name;const cl=climateText[c.climate];
  const s=c.slug;
  const intro=pick(s+'i',[
    `${c.name} is ${lc(c.local)}`,
    `${c.local} For families in ${c.name}, that means a household brief should reflect local routines, not a generic checklist.`,
    `Families in ${c.name}, ${p}, plan household help around ${c.economy}. ${c.local}`,
  ]);
  const areas=c.areas.map(a=>shortArea(a,c.name));
  const answer=`estaff.pk is a domestic staff agency serving ${c.name}, ${p}. It provides housemaids, cooks, drivers, nannies, elderly care attendants, home nurses, gardeners and watchmen for homes in ${listOf(areas,5)}, on a live-in, full-time or part-time basis. CNIC and references are checked, and every placement includes a 6-month free replacement. ${live.contact}.`;
  const context=[
    `${c.name} has ${cl.label}. ${cl.general}`,
    `Many workers in ${c.name} speak ${c.languages}. Agree early which language daily instructions will be given in, especially for cooks, nannies and care staff.`,
    pick(s+'e',[`The local economy is built on ${c.economy}, so working hours for staff often follow the family’s business or office day.`,`With an economy shaped by ${c.economy}, many households need help that fits around long or irregular working days.`,`Because ${c.economy} keep many residents busy, dependable help at home makes a real difference.`]),
  ];
  const faqs:[string,string][]=[
    [`Which agency provides domestic staff in ${c.name}?`,`estaff.pk provides maids, cooks, drivers, nannies, care attendants, home nurses, gardeners and watchmen in ${c.name}, including ${listOf(areas,5)}. ${live.contact}. The company is registered with SECP and offers a 6-month free replacement.`],
    [`How can I arrange domestic staff in ${c.name}?`,`Write down the role, the duties, working hours, live-in or live-out arrangement, salary budget and your area of ${c.name} (for example ${c.areas.slice(0,2).join(' or ')}). Share the brief with estaff.pk, review suitable candidates, interview them and confirm the terms in writing before the start date.`],
    [`Which areas of ${c.name} are covered?`,`The ${c.name} guides cover ${c.areas.join(', ')}. If your area is not listed, share it in your brief; availability is confirmed for each requirement.`],
    [`How much does domestic staff cost in ${c.name}?`,`${live.pay('maids-housekeepers')?`A maid usually earns ${live.pay('maids-housekeepers')}. `:'Staff are paid a market competitive salary. '}Pay depends on the role, duties, hours, experience and whether the person lives in. Tell us the work and your budget and we will confirm the salary and the agency fee in writing before the search starts. Requesting staff is free.`],
    [`Does estaff.pk have an office in ${c.name}?`,`The registered office is in Rawalpindi. Families in ${c.name} are served by phone, WhatsApp and online request, and you interview candidates before you decide.`],
    [`Which household roles can I find in ${c.name}?`,`Cooks and chefs, drivers, maids and housekeepers, nannies and babysitters, elderly care attendants, home nurses, gardeners, watchmen and caretakers, domestic couples and personal attendants.`],
    [`Can businesses in ${c.name} get recruitment, HR or payroll support?`,`Yes. Businesses in ${c.name} can discuss office recruitment, bulk hiring, executive search, HR outsourcing, payroll processing, staff screening and remote teams. These are national services delivered for each agreed scope.`],
    [`What should I check before hiring household staff in ${c.name}?`,`See the original CNIC and keep a copy, call at least two previous employers, and ask for a police character certificate issued by the police in ${p} for roles with access to your home, children, vehicle or elderly family members.`],
    [`${c.name} mein ghar ka mulazim kaise milega?`,`Pehle kaam ki tafseel likhein: kaun sa kaam, kitne ghante, ghar par rehna ya roz aana, tankhwa aur aap ka ilaqa. Phir estaff.pk ke sath brief share karein, candidates se interview karein, CNIC aur references check karein aur sab shartein likh kar tay karein.`],
  ];
  return {intro,answer,context,faqs};
}

// ---------- City × role ----------
export function cityRoleContent(c:City,slug:string,live:LiveFacts){
  const r=roleInfo[slug];const svc=care(slug);const p=provinces[c.province].name;const cl=climateText[c.climate];
  const seed=c.slug+slug;const A=r.article;
  const title=`${r.agency} in ${c.name}`;
  const near=listOf(c.areas.map(a=>shortArea(a,c.name)),4);const pay=live.pay(slug);
  const facts=`${pay?`Usual salary: ${pay}. `:'Salary is market competitive. '}Every placement includes a 6-month free replacement. ${live.contact}.`;
  const answer=pick(seed+'a',[
    `You can hire ${A} ${r.person} in ${c.name} through estaff.pk: live-in, full-time or part-time, in areas such as ${near}. We shortlist candidates and check CNIC and references, and you interview before deciding. ${facts}`,
    `estaff.pk arranges ${A} ${r.person} for homes in ${c.name}, including ${near}. Tell us the duties, hours and budget; we shortlist people with a checked CNIC and references for you to interview. ${facts}`,
    `Looking for ${A} ${r.person} in ${c.name}? estaff.pk covers ${near} with live-in, full-time and part-time arrangements. Candidates’ CNIC and references are checked before you meet them. ${facts}`,
  ]);
  const local=[
    pick(seed+'l',[`${c.local}`,`${c.name} is in ${p}. ${c.local}`,`Local context matters: ${lc(c.local)}`]),
    r.outdoor?cl.outdoor:r.care?cl.care:r.kitchen?cl.kitchen:cl.general,
    pick(seed+'g',[`Candidates in ${c.name} commonly speak ${c.languages}; agree the language for instructions and daily updates at the interview.`,`Most ${r.one}s in ${c.name} work in ${c.languages}, so confirm communication early, especially for written lists or medicine instructions.`,`Language matters for a smooth start: ${c.languages} are widely spoken in ${c.name}.`]),
    r.child?`For childcare in ${c.name}, agree school timings, who may collect the children, and screen time and outdoor play rules before the first day.`:r.care?`For care at home in ${c.name}, keep the doctor’s contact, medicine list and nearest hospital written down where the ${r.one} can see them.`:r.outdoor?`Agree how travel within ${c.name} works, including fuel, tolls or transport costs for duties outside the home.`:`Agree in writing which tasks are daily, which are weekly, and what is not part of the role.`,
  ];
  const [a1,a2,a3]=[c.areas[0],c.areas[1]||c.areas[0],c.areas[2]||c.areas[0]];
  const areaPara=pick(seed+'ap',[
    `Requests in ${c.name} come from very different homes. A large house in ${a1} may want a live-in ${r.one} with quarters, while a flat or smaller home near ${a2} may only need a few fixed hours a day. Say which applies to you before you look at candidates.`,
    `Distance matters inside ${c.name}. ${cap(r.one)}s who live near ${a2} may find a daily commute to ${a1} or ${a3} long, so check where each candidate lives and agree travel time and costs up front.`,
    `Whether you are in ${a1}, ${a2} or ${a3}, name your exact locality in the brief. It helps match candidates who can reach you reliably, and it sets the right expectation for a live-in or live-out arrangement in ${c.name}.`,
    `In ${c.name}, neighbourhoods such as ${a1} and ${a3} have different routines, traffic and housing. A ${r.one} who has worked in a similar home nearby will usually settle in faster.`,
  ]);
  const econPara=pick(seed+'ep',[
    `Because ${c.name}’s economy rests on ${c.economy}, many employers here keep long or irregular hours. Agree how early starts, late finishes and holidays affect the ${r.one}’s schedule and pay.`,
    `${c.name} households linked to ${c.economy} often have busy seasons. If your workload changes during those months, write down how extra hours or extra guests will be handled.`,
    `Daily life in ${c.name} is shaped by ${c.economy}. Think about which days are busiest at home and plan the ${r.one}’s day off for a quieter day.`,
  ]);
  const variants=`Families in ${c.name} search for this in different ways, such as ${r.variants.slice(0,-1).map(v=>`${v} in ${c.name}`).join(', ')} or ${r.variants[r.variants.length-1]} in ${c.name}. ${pick(seed+'v',[`Whichever you need, the brief is what matters: live-in staff need a private room, meals, rest hours and a weekly day off; part-time staff need fixed hours on set days; full-time live-out staff need a clear start and finish time.`,`Choose the arrangement first. A live-in ${r.one} in ${c.name} needs quarters, meals and protected rest; a part-time ${r.one} needs set days and hours; a full-time live-out ${r.one} needs a realistic daily commute.`,`The label matters less than the details. Write down whether the ${r.one} will stay at your home, how many hours a day they work, and which day each week is their own.`])}`;
  const faqs:[string,string][]=[
    [`How much does ${A} ${r.person} cost in ${c.name}?`,pick(seed+'c',[`Expect a market competitive salary rather than one fixed rate: ${r.cost}. Salaries in ${c.name} also vary by experience and area. Tell us the duties and your budget; the salary, agency fee and payment dates are confirmed in writing before the start.`,`Expect to pay a market competitive salary for the job you describe. In ${c.name}, ${r.cost}. Put the agreed monthly salary, overtime and the weekly day off in writing; any agency fee is separate from the salary.`,`Pay in ${c.name} is market competitive and agreed case by case, because ${r.cost}. Ask two or three candidates what they currently earn, then confirm the final figure, payment date and leave in writing.`])],
    [`How do I choose ${A} ${r.person} in ${c.name}?`,pick(seed+'h',[`${r.choose} Compare every candidate against the same written brief.`,`Shortlist two or three people and treat them the same way. ${r.choose}`,`Start from your written brief for ${c.name}, then: ${lc(r.choose)}`])],
    [`What should I check before engaging ${A} ${r.person} in ${c.name}?`,`Check the original CNIC, call previous employers, confirm the candidate understands the duties and hours, and for roles with access to your home or family, ask for a police character certificate from the police in ${p}.`],
    [`How do I agree working hours with ${A} ${r.person} in ${c.name}?`,pick(seed+'w',[`${r.hours} ${cl.general}`,`${cl.general} ${r.hours}`,`${r.hours} In ${c.name}, also plan around ${cl.label}.`])],
  ];
  const roman=`${c.name} mein ${r.roman[0]} chahiye? Pehle kaam, ghante, ghar par rehna ya roz aana, aur tankhwa tay karein. Phir estaff.pk ke sath apna brief share karein, candidates se milein, CNIC aur pichle maalikon se references check karein, aur sab kuch likh kar tay karein. Log isay ${r.roman.map(x=>`“${x} ${c.name}”`).join(' aur ')} ke naam se bhi talash karte hain.`;
  return {title,answer,local,variants,faqs,roman,svc,r,areaPara,econPara};
}

// ---------- City × area ----------
export function cityAreaContent(c:City,area:string,live:LiveFacts){
  const seed=c.slug+area;const p=provinces[c.province].name;
  const intro=pick(seed,[
    `${area} is one of the ${c.name} localities estaff.pk serves. Families here can hire cooks, drivers, maids, nannies, elderly care attendants and caretakers, live-in or daily.`,
    `Looking for household help in ${area}, ${c.name}? estaff.pk provides maids, cooks, drivers, nannies, care attendants and caretakers here, live-in, full-time or part-time.`,
    `estaff.pk provides domestic staff for homes in ${area}, ${c.name}: maids, cooks, drivers, nannies, elderly care attendants and caretakers, live-in or coming daily.`,
  ])+` CNIC and references are checked, and every placement includes a 6-month free replacement. ${live.contact}.`;
  const travel=pick(seed+'t',[
    `For daily (live-out) staff, agree how they will travel to ${area}, what time they must arrive, and who pays for transport if the route is long.`,
    `If the person will come to ${area} every day, confirm the commute and arrival time at the interview, and agree what happens on days when transport is disrupted.`,
    `A live-in arrangement in ${area} needs a private room, meals and rest hours; a live-out arrangement needs a realistic commute to ${area} and a fixed finish time.`,
  ]);
  const faqs:[string,string][]=[
    [`How do I find domestic staff in ${area}, ${c.name}?`,`Choose the role, write the duties, hours and salary budget, and mention ${area} as your location. Share the brief with estaff.pk, interview suitable candidates, check CNIC and references, then agree terms in writing.`],
    [`Can I get live-in staff in ${area}?`,`Yes, you can request live-in or live-out help for ${area}. For live-in staff, describe the room, meals, rest hours and weekly day off in your brief.`],
    [`What checks should I do for household staff in ${area}?`,`Check the original CNIC, speak to previous employers, and for roles with access to your home or family ask for a police character certificate from the police in ${p}.`],
  ];
  const roman=`${area} ${c.name} mein ${pick(seed+'r',['bawarchi, driver ya kam wali','nanny, mali ya chowkidar','buzurgon ki dekh bhal ke liye attendant'])} chahiye? Apna kaam, ghante aur tankhwa likhein, ${area} ka pata batayein, aur estaff.pk ke sath brief share karein.`;
  const others=c.areas.filter(a=>a!==area);const near=others.length?pick(seed+'n',[`Families in nearby ${others.slice(0,2).join(' and ')} use the same role guides, so candidates who already work close to ${area} may be easier to match.`,`If you cannot find the right person for ${area}, widen the search to ${others.slice(0,3).join(', ')} and agree a commute that is realistic every day.`,`${area} sits within ${c.name}’s wider network of neighbourhoods such as ${others.slice(-2).join(' and ')}, so mention any flexibility on travel in your brief.`]):'';
  return {intro,travel,faqs,roman,near};
}

export const businessKeywords:{slug:string;phrase:string;text:string}[]=[
  {slug:'corporate-recruitment',phrase:'Recruitment agency',text:'office, sales, accounts, admin and IT hiring'},
  {slug:'bulk-hiring',phrase:'Bulk recruitment services',text:'many hires on one plan, from interviews to joining dates'},
  {slug:'executive-search',phrase:'Executive search firm',text:'senior and leadership roles found discreetly'},
  {slug:'technical-recruitment',phrase:'Technical recruitment agency',text:'IT, software and engineering roles'},
  {slug:'industrial-staffing',phrase:'Industrial staffing agency',text:'contract and factory workforce planning'},
  {slug:'hr-outsourcing',phrase:'HR outsourcing services',text:'employee records, onboarding, attendance and leave'},
  {slug:'payroll-management',phrase:'Payroll outsourcing',text:'monthly salary processing, payslips and reports'},
  {slug:'staff-screening',phrase:'Background check services',text:'identity, reference and document checks'},
  {slug:'remote-staff',phrase:'Remote staffing agency',text:'virtual assistants, support agents and developers'},
  {slug:'business-process-outsourcing',phrase:'Business process outsourcing',text:'back office, data and customer support work'},
  {slug:'hr-consultancy',phrase:'HR consultancy services',text:'policies, structures and HR audits'},
  {slug:'hris-support',phrase:'HRIS implementation support',text:'HR software and attendance system set-up'},
  {slug:'training-development',phrase:'Employee training services',text:'workplace and staff development programmes'},
  {slug:'facility-management',phrase:'Facility management services',text:'office support, housekeeping and facilities staff'},
];

export {nearbyCities};

export const areaRoleLine=(city:string,area:string,one:string,duty:string)=>pick(city+area+one,[`A ${one} for a home in ${area}: ${duty}.`,`Families in ${area} usually ask a ${one} to handle ${duty}.`,`Plan the ${one}’s day in ${area} around ${duty}.`,`For ${area}, start the ${one} brief with ${duty}.`]);
