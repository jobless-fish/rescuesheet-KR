// 구조 시트 표준 문구 용어집 (ISO 17840 제목·범례 + 제조사 공통 문구)
// 한 줄 = 한글 | 원문 | 원문 … (영어·독일어). 원문과 완전히 같을 때만 쓰인다.
import { key } from './blocks.js';

// 시트의 정해진 장 순서. 색은 ISO 17840-3 제목 띠 색.
export const SECTIONS = [
  ['1. 식별', '#bdbdbd', /^1(identifi|fahrzeugidentif)/], ['2. 고정·안정화', '#c8f7c5', /^2(immobili|fixierung|wegfahrsperre)/],
  ['3. 위험 차단', '#ffc000', /^3(disable|direktegef|ausschalt|abschaltung|beseitigen)/], ['4. 탑승자 접근', '#66ff33', /^4(acc?ess|zugang)/],
  ['5. 저장 에너지', '#ffff00', /^5(stored|gespeicherte|imfahrzeug)/], ['6. 화재', '#ff2a1a', /^6(incaseoffire|imbrandfall)/],
  ['7. 침수', '#1414ff', /^(7incaseofsub|incaseofsubmersion|[67]fahrzeugunterwasser|7imwasser|7beiunter)/], ['8. 견인·보관', '#ffcc99', /^8(towing|abschleppen)/],
  ['9. 추가 정보', '#8eaadb', /^9(important|wichtige)/], ['10. 기호 설명', '#e6e6e6', /^10(explanation|erl|erkl)/],
];

// 국내 긴급대응가이드의 장 제목. 새 양식(번호 0~10)과 옛 양식(번호 없는 제목)을 함께 찾는다.
export const SECTIONS_KO = [
  ['구조 시트', '#dbe9ff', /^(0긴급대응요약서|긴급대응요약서|idnoversionno|page1of\d)/],
  ['1. 식별', '#bdbdbd', /^1(소개|식별|차량식별)|^(전기차|하이브리드|.{2,14})식별$/], ['2. 고정', '#c8f7c5', /^2차량(고정|의고정)|^(차량고정|초기대응)/],
  ['3. 고전압 차단', '#ffc000', /^3(고전압시스템|고전압(기기)?(비활성|무력|차단)|직접|시스템)|^(시스템무력화|고전압(시스템)?(차단$|차단절차|차단방법|비활성화))/], ['4. 구조', '#66ff33', /^4(구조|탑승자)|^(구출(작업|방법|절차)?|구조(작업|방법|절차))$/],
  ['5. 고전압 시스템', '#ffff00', /^5(고전압시스템|축적|저장)/], ['6. 화재', '#ff2a1a', /^6화재|^(1)?화재(\/?소방|진압|진압작업|발생시?|대응|안전)?$|^소방$/],
  ['7. 침수', '#1414ff', /^7침수|^침수(차량|시|대응)?$/], ['8. 견인·보관', '#ffcc99', /^8(차량)?견인|^(차량)?견인(및.*|운반.*)?$/], ['9. 기타', '#8eaadb', /^9기타/], ['10. 기호 설명', '#e6e6e6', /^10사용된/],
];

const T = `
1. 차량 식별 | 1. Identification / recognition | 1. Identifikation / Erkennung
2. 고정 / 안정화 / 들어올리기 | 2. Immobilisation / stabilisation / lifting | 2. Immobilization / stabilization / lifting | 2. Immobilisierung / Stabilisierung / Anheben
3. 직접 위험 차단 / 안전 수칙 | 3. Disable direct hazards / safety regulations | 3. Beseitigen direkter Gefahren / Sicherheitsvorschriften
4. 탑승자 접근 | 4. Access to the occupants | 4. Acces to the occupants | 4. Zugang zu den Insassen
5. 저장 에너지 / 액체 / 기체 / 고체 | 5. Stored energy / liquids / gases / solids | 5. Gespeicherte Energie / Flüssigkeiten / Gase / Feststoffe
6. 화재 시 | 6. In case of fire | 6. Im Brandfall
7. 침수 시 | 7. In case of submersion | 7. Bei Untertauchen
침수 시 | In case of submersion
8. 견인 / 운송 / 보관 | 8. Towing / transportation / storage | 8. Abschleppen / Transport / Lagerung
9. 중요 추가 정보 | 9. Important additional information | 9. Wichtige zusätzliche Informationen
10. 사용된 그림기호 설명 | 10. Explanation of pictograms used | 10. Erläuterung der verwendeten Piktogramme

에어백 | Airbag | Airbags
에어백 가스발생기 | Stored gas inflator | Gas inflator | Gas generator | Gasgenerator | Gaskartusche
안전벨트 프리텐셔너 | Seat belt pretensioner | Seat belt pre-tensioners | Seat belt tensioner | Seatbelt pretensioner | Gurtstraffer
에어백 제어장치 | SRS control unit | SRS-Steuergerät | Airbag-Steuergerät | Airbagsteuergerät
제어장치 | Control unit | Steuergerät
보행자 보호장치 | Pedestrian protection active system | Pedestrian protection system | Active pedestrian protection system | Fußgängerschutzsystem | Aktives Fußgängerschutzsystem
전복 보호장치 (자동 롤바) | Automatic rollover protection system | Automatic rollover protection | Überrollschutz | Automatisches Überrollschutzsystem
가스 스트럿 / 압축 스프링 | Gas strut / preloaded spring | Gas strut | Gasdruckdämpfer | Gasdruckdämpfer / vorgespannte Feder | Gasdruckfeder
고강도 보강 부위 | High strength zone | High-strength zones | Reinforcements | Reinforcement | Body reinforcement | Structural reinforcements | Karosserieverstärkung | Hochfeste Zone
특별 주의 부위 | Zone requiring special attention | Special attention | Bereich, der besondere Aufmerksamkeit erfordert
저전압(12V) 배터리 | Battery low voltage | Battery, low voltage | Battery pack, low-voltage | Low voltage battery | Low voltage battery (12 V) | 12V battery | Niedervoltbatterie | Batterie, Niedervolt
배터리 | Battery | Batterie
울트라 커패시터, 저전압 | Ultra capacitor, low voltage | Ultra-capacitor, low voltage | Ultrakondensator, Niedervolt
울트라 커패시터, 고전압 | Ultra capacitor, high voltage | High voltage ultra-capacitor | High voltage ultra capacitor | Ultrakondensator, Hochvolt
연료탱크 | Fuel tank | Kraftstofftank
연료탱크 내용물: 휘발유/에탄올 | Fuel tank content gasoline/ethanol
가스탱크 | Gas tank | Gastank | Gas cylinder
안전밸브 | Safety valve | Safety value | Sicherheitsventil
고전압 배터리 | High voltage battery | High-voltage battery | Battery pack, high-voltage | High voltage battery pack | Battery, high-voltage | High Voltage (HV) Battery | Hochvoltbatterie | Batteriepack, Hochvolt | Hochvolt-Batterie
고전압 부품 | High voltage component | High voltage components | Hochvoltkomponente | Hochvoltkomponenten | Hochvolt-Komponente
고전압 케이블 | High voltage power cable | Power cable, high-voltage | High voltage cable | Hochvoltkabel | Hochvolt-Kabel
고전압 케이블 / 부품 | High voltage power cable / component | High voltage cable / component | Hochvoltkabel / Hochvoltkomponente
고전압 차단장치 | High voltage disconnect | High voltage cut-off | Separator, high-voltage | High voltage device that disconnects high voltage | Hochvolt-Trennstelle | Hochvolttrennstelle
고전압 차단장치 (절단 방식) | High voltage disconnect (cutting solution) | High voltage diconnect (cutting solution)
고전압을 끊는 저전압 장치 | Low voltage device that disconnects high voltage | Low-voltage device that disconncts high-voltage | High-voltage separator to low voltage
고전압 차단용 퓨즈박스 | Fuse box disabling high voltage | Fuse box disabling high voltage system | Sicherungskasten zur Deaktivierung der Hochvoltanlage
퓨즈박스 | Fuse box | Sicherungskasten
케이블 절단 위치 | Cable cut | Kabelschnitt
비상 차단 지점 | Emergency disconnect
범례 | Legend | Legende
추가 정보 | Additional information | Zusätzliche Informationen
참고: 그림은 장착 가능한 최대 사양을 나타냄 | Note: The illustration shows the maximum possible range of equipment. | This overview shows the maximum range of equipment of the vehicle
중요: 자세한 내용은 구조 매뉴얼 참조 | Important: For more information see rescue manual.
운전석 쪽만 | Driver side only | Driver only | Nur Fahrerseite | Nur Fahrer
선택 사양 | Optional
시트 번호 | ID No. | Document number | Document N° | ID-Nr.
개정 번호 | Version No. | Version N°
개정일 | Version date

전기차 | Electric vehicle
하이브리드차 (휘발유 계열 연료) | Hybrid Electric Vehicle on fuel of liquid group 2 | Petrol Hybrid Electric vehicle
휘발유 계열 연료 차량 | Vehicle on fuel of liquid group 2
경유 계열 연료 차량 | Vehicle on fuel of liquid group 1
고전압 경고 | Warning high voltage | High voltage warning | High voltage! | Dangerous voltage
감전 경고 | Warning, Electricity
일반 경고 | General warning sign
주의 | Caution
주의, 위험 | Caution, danger
위험 | Danger
저온 경고 (동상 위험) | Warning; low temperature | Warning low temperature
인화성 | Flammable | Risk of flammability
폭발성 | Explosive | Risk of an explosion
부식성 | Corrosives | Corrosive | Risk of corrosive material/substances
인체 유해 | Hazardous to the human health | Hazardous to human health | Hazards to the human health | Risk of damaging human health
급성 독성 | Acute toxicity | Risk of acute toxicity
환경 유해 | Environmental hazard
물로 진화 | Use water to extinguish the fire
열화상 카메라 사용 | Use thermal infrared camera | Use IR Camera (thermal imaging)
에어컨 부품 (냉매) | Air-conditioning component
에어컨 냉매 가스 | Air Conditioner Refrigerant Gas
보닛 | Bonnet | Hood
트렁크 | Boot | Trunk
스마트키를 차에서 멀리 둘 것 | Remove smart key
리튬이온 | Li-ion | Li-Ionen
리튬이온 배터리 | Lithium-ion battery

고정 | Immobilisation | Immobilization | Immobilisation: | Immobilization: | Immobilize the vehicle
차량 안정화 | Stabilize the Vehicle
리프팅 포인트 | Lifting points | Lifting points: | Suitable lifting points | Appropriate lifting points | Appropriate lift area
차량 하부 리프팅 포인트 | Lifting points under the vehicle: | Lifting positions at car underbody:
안정화 / 리프팅 포인트 | Stabilisation / lifting points | Stabilization / lifting points | Stabilisation-lifting point
차량 무게중심 | Vehicle Center of Gravity
보강된 추가 리프팅 포인트 | Extra Reinforced Lifting Points
표준 잭 위치 | Standard Jack Locations
옆으로 누운 차의 안전한 받침 지점 | Safe stabilization points for resting on its side
바퀴에 고임목을 댈 것 | Chock wheels
바퀴에 고임목을 대고 주차 브레이크를 채운다 | Chock the wheels. Set the parking brake. | Chock the wheels and engage the parking brake. | Block wheels and set parking brake
바퀴에 고임목을 대고 스위치를 당겨 주차 브레이크를 채운다 | Chock the wheels and pull the switch to set the parking brake.
주차 브레이크를 채운다 | Apply the parking brake
P단 스위치를 누른다 | Press the P position switch. | Press "P" button. | Press the "P" button | Press switch P
눌러서 P단 | Push to park
자동변속기 차량은 P단에 넣는다 | For automatic transmission vehicles, shift into park (P) gear.
시동 스위치를 끈다 | Turn the ignition switch off | Turn off the ignition | Switch off ignition
브레이크를 밟지 말고 START-STOP 버튼을 누른다 | Press the START-STOP button without depressing the brake pedal | Press START-STOP switch without pressing the footbrake.

배터리 접근 | Access to the battery | Access to 12 V Battery
차단 절차 | Disabling procedure | Disabling: | Procedure for deactivation
기본 방법 | Standard method | Main disable method | Main Procedure
대체 방법 | Alternative method | Secondary disable method | Alternative Procedure
고전압 시스템 차단 | Disable the HV System | Deactivation of high voltage system
엔진룸 | Engine Compartment
보닛을 연다 | Open bonnet | Open the hood | Open the hood: | Raise the hood
보닛 잠금을 푼다 | Release the bonnet
해제 레버를 당긴다 | Pull the release lever
엔진룸에 있는 배터리 | Battery in the engine compartment
트렁크에 있는 배터리 | Battery in the trunk.
음극(−) 단자를 분리한다 | Disconnect the negative(-) terminal
양극(+) 단자를 분리한다 | Disconnect the positive(+) terminal | Disconnect the positve(+) terminal
12V 배터리를 분리한다 | Disconnect the 12 V battery. | Disconnect 12 Volt battery | Disconnect the 12-volt battery
엔진룸 퓨즈박스 덮개를 연다 | Open cover of the fuse box in the engine compartment
고전압 차단 스위치의 노란 레버를 위로 당긴다 | Pull up the yellow lever in the high voltage cut-off switch
서비스 인터록을 위로 당긴다 | Pull up the "Service Interlock"
서비스 인터록은 완전히 빠지지 않는다 | "Service Interlock" is not completely removable.
퓨즈를 뽑는다 | Pull out fuse
노란 고리를 당긴다 | Pull the yellow loop
덮개를 제거한다 | Remove the cover | Remove flap
충전 커넥터를 분리한다 | Disconnect the charging connector
충전기에서 분리 (비상 해제) | Disconnect from the charging station (emergency release) | Separate from charging station (emergency release)
모든 고전압 케이블은 피복이 주황색이다 | All high voltage cables have ORANGE INSULATION.
주황색 케이블 | Orange cable
충전구 | Charging door | Charging port | Charge port | Charging connection
엔진 소리가 없어도 시동이 꺼진 것이 아니다. 완전히 끄기 전까지 소리 없이 움직이거나 즉시 다시 시동될 수 있다. 적절한 개인보호장비를 착용할 것 | LACK OF ENGINE NOISE DOES NOT MEAN VEHICLE IS OFF. SILENT MOVEMENT OR INSTANT RESTART CAPABILITY EXISTS UNTIL VEHICLE IS FULLY SHUT DOWN. WEAR APPROPRIATE PPE. | WARNING LACK OF ENGINE NOISE DOES NOT MEAN VEHICLE IS OFF. SILENT MOVEMENT OR INSTANT RESTART CAPABILITY EXISTS UNTIL VEHICLE IS FULLY SHUT DOWN. WEAR APPROPRIATE PERSONAL PROTECTIVE EQUIPMENT (PPE). | The absence of engine noise does not mean that the vehicle is switched off. Quiet movement or restart capability is possible until the vehicle is switched off completely. Wear appropriate personal protective equipment.
엔진 소리가 없어도 시동이 꺼진 것이 아니다. 완전히 끄기 전까지 소리 없이 움직이거나 즉시 다시 시동될 수 있다 | Lack of engine noise does not mean vehicle is off. Silent movement or instant restart capability exists until vehicle is fully shut down.
손상된 고전압 부품·배선·배터리를 만지거나 자르거나 열지 말 것! 적절한 보호장비를 착용할 것! | Do not touch, cut or open damaged high-voltage components, lines and high-voltage battery! Wear appropriate protective equipment!
고전압 부품이나 케이블을 절대 자르거나 열지 말 것 | Never cut or open high voltage components or cables.

시트 조절 | Seat adjustment | Seat adjustment:
스티어링 칼럼 조절 | Steering column adjustment
도어 손잡이 | Door handle
도어 바깥 손잡이가 튀어나오지 않으면 앞쪽을 안으로 누른다 | When the door outer handle doesn't pop-out, push the front side inwards.
차체 | Vehicle body
유리 | Glass
유리 종류 | Glass types | Glass types: | Glas types:
접합유리 | Laminated | Laminated safety glass | Laminated glass | Composite safety glass
강화유리 | Tempered | Toughened safety glass | Tempered glass | Single-layer safety glass
경화강 | Hardened Steel
경화강 (100K 이상) | Hardened Steel(100K↑)

배터리에서 냉각수가 새면 불안정해져 열폭주 위험이 있다. 열화상 카메라로 배터리 온도를 확인할 것 | When coolant leaks from the battery pack, it can become unstable with risk of thermal runaway. Check battery pack temperature with thermal imaging camera.
다량의 물을 사용할 것 | Use large amount of water | USE COPIOUS AMOUNTS OF WATER | Use lots of water to extinguish the fire. | Extinguish with large quantities of water.
배터리 재발화 주의! | BATTERY RE-IGNITION! | Warning: Battery re-ignition | POSSIBLE BATTERY RE-IGNITION! | RE-IGNITION POSSIBLE!
고전압 배터리: 다시 불이 붙을 수 있음! | High-voltage battery: Repeated ignition is possible!
보닛과 트렁크 문이 튀어 나갈 위험 | Risk of missile effect of hood and tailgate. | Risk of missile effect of hood and trunk.
고전압 차단 스위치를 포함해 어떤 고전압 부품이나 케이블도 만지지 말 것. 감전 위험이 있다. 차량을 물 밖으로 꺼낸 뒤에만 작업할 것 | Do not touch any of the high-voltage components or cables including the high voltage cut-off switch, as doing so poses an electrocution hazard. Work on the vehicle only after the vehicle has been pulled out of the water.
차량을 물에 담가 배터리 화재를 끄거나 식히지 말 것 | DO NOT SUBMERGE VEHICLE TO EXTINGUISH/COOL BATTERY FIRE
고전압 배터리 온도를 최소 24시간 관찰할 것 | MONITOR HV BATTERY TEMPERATURE FOR AT LEAST 24 HOURS
운송 전에 고전압 배터리 온도를 확인할 것 | HV BATTERY TEMPERATURE SHOULD BE CHECKED BEFORE TRANSPORT
배터리 외함을 식히려면 다량의 물을 사용할 것 | USE LARGE AMOUNTS OF WATER TO COOL THE BATTERY ENCLOSURE
다른 차량과 안전거리를 두고 보관할 것 | Store at safe distance from other vehicles
가능 | OK | OK:
금지 | Not OK | Not OK:
사고 차량을 구동축 바퀴로 굴려 견인하지 말 것 | Do not tow a vehicle that has been involved in an accident on its drive axles.
돌리 | Dollies
1. 차량 식별 | 1. Identifizierung / Erkennung | 1. Fahrzeugidentifizierung/Erkennungsmerkmale | 1. Fahrzeugidentifzierung/Erkennungsmerkmale
2. 고정 / 안정화 / 들어올리기 | 2. Immobilisieren / Stabilisieren / Anheben | 2. Fixierung / Stabilisierung / Heben | 2. Wegfahrsperre/Stabilisierung/Hebepunkte
3. 직접 위험 차단 / 안전 수칙 | 3. Direkte Gefahren ausschalten / Sicherheitsbestimmungen | 3. Ausschaltung direkter Gefahren / Sicherheitsbestimmungen | 3. Direkte Gefahren beseitigen / Sicherheitsbestimmungen | 3. Direkte Gefahren beseitigen / Sicherheitsvorschriften | 3. Abschaltung direkter Gefährdungen/Sicherheitsvorschriften | 3. Ausschalten direkter Gefahren / Sicherheitsmaßnahmen
4. 탑승자 접근 | 4. Zugang zu Insassen | 4. Zugang zum Fahrgastraum
5. 저장 에너지 / 액체 / 기체 / 고체 | 5. Im Fahrzeug mitgeführte Kraftstoffe/Flüssigkeiten/Gase/Feststoffe
6. 침수 시 | 6. Fahrzeug unter Wasser
7. 침수 시 | 7. Fahrzeug unter Wasser | 7. Im Wasser
8. 견인 / 운송 / 보관 | 8. Abschleppen/Transport/Aufbewahrung
9. 중요 추가 정보 | 9. Wichtige Zusatzinformationen
10. 사용된 그림기호 설명 | 10. Erklärung der Piktogramme | 10. Erklärung der verwendeten Piktogramme

에어백 가스발생기 | Gasaufblasevorrichtung
안전벨트 프리텐셔너 | Gurtstraffer für den Sicherheitsgurt
특별 주의 부위 | Bereich bedarf besonderer Aufmerksamkeit | Zone, die besondere Aufmerksamkeit erfordert | Sensibler Bereich
울트라 커패시터, 저전압 | Niedervolt-Kondensator | Niedervolt-Ultrakondensator | Ultra-Kondensator, Niederspannung
울트라 커패시터, 고전압 | Hochspannungskondensator | Hochvolt-Kondensator | Hochvolt-Ultrakondensator | Ultra-Kondensator, Hochspannung
저전압(12V) 배터리 | Batterie, Niederspannung | Niederspannungsbatterie | 12V Batterie | 12-Volt-Batterie
연료탱크 | Treibstofftank
연료탱크 (휘발유/에탄올) | Benzin-/Ethanol-Kraftstofftank
고전압 배터리 | Hochspannungsbatterie | Batterie, Hochspannung
고전압 부품 | Hochspannungskomponente | Hochspannungskomponenten
고전압 케이블 | Hochspannungskabel
고전압을 끊는 저전압 장치 | Hochvolt-Trennung an Niedervolt-Trennstelle | Niederspannungselement das die Hochspannung abschaltet
고전압 차단용 퓨즈 | Sicherung zur Abschaltung der Hochspannung
고전압 퓨즈 | Hochvoltsicherung
케이블 절단 위치 | Kabeltrennstelle
가스 스트럿 / 압축 스프링 | Gasdruckfeder/vorgespannte Feder
에어컨 부품 (냉매) | Komponente der Klimaanlage
에어컨 | Klimaanlage
차명 | Modellname | Modellbezeichnung | Model name | Car Name | Model designation
브랜드 로고 | Markenlogo | Markenlogoname | Brand Emblem | Brand Logo Name
개정일 | Versionsdatum
개정 번호 | Versions-Nr.
사륜구동 | Allradantrieb | All Wheel Drive
전기차 | Elektrofahrzeug
휘발유 차량 | Fahrzeug mit Benzinmotor
휘발유 | Benzin
경유 | Diesel
48V 리튬이온 | 48 V Li-Ionen
48V 리튬이온 배터리 | 48 V [LI-IONEN] Batterie:
일반 안내 | Allgemeine Hinweise
차량 식별 특징 | Vehicle identification features

위험 | Gefahr
고전압 경고 | Spannungsgefahr
폭발성 | Explosiv
부식성 | Korrosiv
인화성 | Entzündbar
급성 독성 | Akute Toxizität
환경 유해 | Umweltgefährlich
인체 유해 | Gesundheitsschädlich
물로 진화 | Mit Wasser löschen
열화상 카메라 사용 | IR-Wärmebildkamera benutzen
금지 | Nicht OK
올바름 | RICHTIG:
잘못됨 | FALSCH:
부품이 튀어 나갈 수 있음 | Mögliche Geschosswirkung
화약식 장치 작동 | Pyrotechnische Auslösung

보닛 | Motorhaube
트렁크 | Kofferraum
테일게이트 | Heckklappe | Tailgate
테일게이트를 연다 | Heckklappe öffnen
충전구 | Ladeklappe | Ladeabdeckung
주유구 | Tankklappe
견인 고리 | Abschleppöse | Abschlepphaken
견인 고리는 트렁크의 공구함에 있다 | Der Abschlepphaken befindet sich im Werkzeugkoffer im Kofferraum.
돌리 | Dolly | Rollbock
앞쪽 | Vorne:
뒤쪽 | Hinten:
차량 아래쪽 | Unterseite | Picture from underneath
수동 | Manuell | MANUAL
전동 | ELEKTRISCH | MIT STROM
당김 | ZIEHEN | PULL
누름 | DRÜCKEN | PUSH
또는 | oder

고정 | Immobilisierung | Immobilisieren | Immobilize vehicle:
차량을 완전히 고정한다 | Completely immobilize the vehicle
차량 고정 및 시스템 차단 | Fahrzeug immobilisieren und deaktivieren
차량 하부 리프팅 포인트 | Hebepunkte unter dem Fahrzeug: | Anschlagpunkte an der Unterseite des Fahrzeugs: | Hebepunkte an der Unterseite des Fahrzeugs:
리프팅 포인트 | Anschlagpunkt
리프팅·받침 지점 | HEBE-/STÜTZPUNKTE
바퀴에 고임목을 대고 스위치를 당겨 주차 브레이크를 채운다 | Unterlegkeile unterlegen und Schalter herausziehen, um Feststellbremse zu betätigen.
바퀴에 고임목을 대고 스위치로 전자식 주차 브레이크를 채운다 | Räder verkeilen und elektronische Parkbremse über den Schalter betätigen.
바퀴에 고임목을 대고 레버로 주차 브레이크를 채운다 | Räder verkeilen und Feststellbremse betätigen mit Hilfe des Hebels.
바퀴에 고임목을 대고 주차 브레이크를 채운다 | Block wheels and set the parking brake
자동변속기 차량은 P단에 넣는다 | Automatikfahrzeuge in die Parkstellung (P) bringen.
주차 브레이크를 당겨 올린다 | Pull up parking brake
주차 브레이크가 자동으로 채워진다 | Parking brake will be automatically activated
차량을 안정시키려면 A필러와 C필러 바로 아래 네 지점에 나무 블록 같은 받침을 댄다 | Zur Stabilisierung des Fahrzeugs müssen an vier Punkten direkt unter der A- und der C-Säule Stützhilfen platziert werden, z. B. Holzklötze oder Ähnliches.
차량을 안정시키려면 B필러와 C필러 바로 아래 네 지점에 나무 블록 같은 받침을 댄다 | Um das Fahrzeug zu stabilisieren, verkeilen Sie es direkt an vier Punkten unter der B- und C-Säule mit Holzklötzen oder vergleichbaren Objekten.
앞·뒤 필러 아래 네 지점에 나무 블록 같은 받침을 댄다 | Place cribbing such as wooden blocks at the four points under the front and rear pillars.
배기장치, 연료계통, 고전압 케이블 아래에는 나무 블록이나 구조용 에어백 같은 받침을 대지 말 것. 화재, 감전, 가스 누출 위험이 있다 | Keine Stützhilfen, z. B. Holzklötze oder Lufthebekissen für Rettungseinsätze, unter der Auspuffanlage, dem Kraftstoffsystem oder den Hochvoltkabeln anbringen. Andernfalls besteht die Gefahr eines Brandes, Stromschlages oder Gasaustrittes.

배터리 접근 | Zugang zur Batterie
12V 배터리 접근 | Zugang zur 12V Batterie
48V 배터리 접근 | Zugang zur 48V Batterie
서비스 인터록 접근 | Zugang zur Wartungsverriegelung:
접근 | Zugriff: | Zugang: | Access:
배터리 접근 방법은 위 그림 참조 | Zugriff auf die Batterie oben gezeigt | Access to battery shown above
엔진룸에 있는 배터리 | Batterie im Motorraum
엔진룸에 있는 12V 배터리 | 12-V-Batterie im Motorraum
트렁크에 있는 배터리 | Batterie im Kofferraum.
배터리는 엔진룸에 있다 | Die Batterie befindet sich im Motorraum
차단 절차 | Deaktivierung: | Deaktivieren: | Deaktivierungsverfahren | Vorgehensweise Abschaltung
12V 배터리 차단 | Deaktivierung der 12-Volt-Batterie: | Deaktivierung der 12-V-Batterie:
고전압 배터리 차단 | Deaktivierung der Hochvoltbatterie:
음극(−) 단자를 분리한다 | Minuspol (-) abklemmen
양극(+) 단자를 분리한다 | Pluspol (+) abklemmen
보닛을 연다 | Motorhaube öffnen
해제 레버 | Entriegelungshebel
운전석 쪽 보닛 해제 레버(1)를 조작한다 | Den Entriegelungshebel der Motorhaube (1) auf der Fahrerseite betätigen.
차량 앞쪽에서 2차 잠금 해제 레버(2)를 왼쪽으로 민다 | An der Frontseite des Fahrzeugs den sekundären Entriegelungshebel (2) nach links drücken.
보닛을 살짝 들고 가운데의 2차 잠금(1)을 위로 민 다음 보닛(2)을 들어 올린다 | Heben Sie die Motorhaube leicht an, drücken Sie die sekundäre Verriegelung (1) in der Mitte der Haube nach oben und heben Sie die Haube (2) an.
화물 덮개를 제거한다 | Gepäckabdeckung entfernen
덮개를 제거한다 | Abdeckung entfernen.
시동 스위치를 끈다 | Zündung ausschalten | Zündschalter in AUS-Stellung bringen
START/STOP 버튼을 눌러 시동을 끈다 | Press the "Start / Stop" button to switch off the vehicle
고전압 시스템이 켜져 있는지 확인한다. 표시: | Prüfen ob das Hochvoltsystem eingeschaltet ist. Symbol:
시스템이 켜져 있으면 START-STOP 버튼을 한 번 누른다 | Ist das System aktiv, Start-Stopp Knopf einmal betätigen.
12V 배터리를 분리할 수 없으면 에어백 등 탑승자 보호장치가 계속 작동 상태다! | Kann die 12 Volt Batterie nicht abgeklemmt werden, sind die Rückhaltesysteme weiterhin aktiv!
12V 배터리를 분리하면 전기 장치를 작동할 수 없다 | When the 12 V battery is disconnected, electrical components cannot be operated.
에어백과 안전벨트 프리텐셔너가 작동하지 않게 된다 | The passive safety systems (airbags and seat belt pre-tensioners) are deactivated.
기본 또는 대체 절차로 차량을 완전히 끈다 | Perform procedure Main or Alternative to completely shut off the vehicle.
서비스 인터록은 완전히 빠지지 않는다 | Die Wartungsverriegelung ist nicht vollständig entfernbar.
서비스 인터록 커넥터의 케이블을 절단해 고전압 시스템을 차단한다 | Kabel des Wartungsverriegelungssteckers durchtrennen, um das Hochvoltsystem zu deaktivieren.
48V 배터리에서 12V 케이블(+)을 분리한다 | 12-V-Kabel (+) vom 48-V-Batteriepack abklemmen
48V 케이블(−), 48V 케이블(+)을 순서대로 분리하고 BMS-ESTN 케이블을 분리한다 | 48-V-Kabel (-) und 48-V-Kabel (+) der Reihe nach abklemmen und das BMS-ESTN-Kabel abklemmen
10분 기다린 뒤 위에 표시된 48V 배터리에 접근한다 | 10 Min. warten und Zugriff auf die oben gezeigte 48-V-Batterie schaffen
① 고전압 연결됨 ② 고전압 분리됨 | ① HV verbunden ② HV getrennt | ①HV connected ②HV disconnected
에어백과 안전벨트 프리텐셔너가 작동한 사고에서는 고전압 시스템이 자동으로 꺼진다. 그 밖의 경우에는 아래 방법으로 차단할 것 | BEI EINEM UNFALL, BEI DEM AIRBAGS UND GURTSTRAFFER AKTIVIERT WURDEN, SCHALTET SICH DAS HV-SYSTEM AUTOMATISCH AUS. FÜR ALLE ANDEREN FÄLLE DIE UNTENSTEHENDEN DEAKTIVIERUNGSMETHODEN BEFOLGEN. | BEI UNFÄLLEN MIT AUTOMATISCHER AKTIVIERUNG DER AIRBAGS UND DER GURTSTRAFFER SCHALTET SICH DAS HOCHVOLTSYSTEM AUTOMATISCH AB. IN ALLEN ANDEREN FÄLLEN MUSS DAS HOCHVOLTSYSTEM WIE UNTEN BESCHRIEBEN DEAKTIVIERT WERDEN. | IN CASE OF AN ACCIDENT, WHERE AIRBAGS AND SEATBELT PRETENSIONER WERE ACTIVATED, THE HV-SYSTEM SWITCH'S OFF AUTOMATICALLY. FOR ALL OTHER CASES USE THE DISABLING METHODS BELOW
에어백이 터진 사고에서는 고전압 시스템이 자동으로 꺼진다 | The high voltage system is automatically switched off in case of a crash with airbag(s) deployment.
에어백이 터진 사고에서는 고전압 시스템이 자동으로 차단된다. 차단하고 약 20초가 지나야 전기가 사라진다 | In the event of an accident in which the airbags are deployed, the high-voltage system will be automatically deactivated. The high-voltage system is de-energised approx. 20 seconds after deactivation.
그 밖의 경우에는 다음과 같이 고전압 시스템을 차단한다 | For all other cases, deactivate the high voltage system as follows:
엔진 소리가 없어도 시동이 꺼진 것이 아니다 | Lack of engine noise does not mean that the ignition is off.
시동을 완전히 끄기 전까지 다시 시동될 수 있다 | A restart is possible until the ignition is switched off.
엔진 소리가 없어도 시동이 꺼진 것이 아니다. 완전히 끄기 전까지 소리 없이 갑자기 움직일 수 있다 | EIN FEHLENDES MOTORGERÄUSCH BEDEUTET NICHT, DASS DAS FAHRZEUG ABGESCHALTET IST: ES KANN SICH BIS ZUR VOLLSTÄNDIGEN ABSCHALTUNG LAUTLOS UND UNVERMITTELT IN BEWEGUNG SETZEN.
엔진 소리가 없어도 시동이 꺼진 것이 아니다. 완전히 끄기 전까지 소리 없이 움직이거나 즉시 다시 시동될 수 있다 | FEHLENDE MOTORGERÄUSCHE BEDEUTEN NICHT, DASS DAS FAHRZEUG AUSGESCHALTET IST: EINE GERÄUSCHLOSE BEWEGUNG ODER EIN SOFORTIGER NEUSTART IST MÖGLICH, BIS DAS FAHRZEUG VOLLSTÄNDIG AUSGESCHALTET IST.

시트 조절 | Sitzverstellung | Sitzpositionseinstellung
시트 앞뒤 조절 | Horizontale Sitzverstellung
시트 높이 조절 | Sitzhöhenverstellung
스티어링 칼럼 조절 | Lenksäulenverstellung | Lenksäuleneinstellung
스티어링 휠 기울기 조절 | Neigungsverstellung des Lenkrads
도어 손잡이 | Türgriff | Türgriffe
차체 | Karosserie | Fahrzeugkarosserie
차체: 초고장력 강판 부위 | Karosserie – Teile aus ultrahochfestem Stahl
유리 | Glas | Scheiben | Window Glass
경화강 | Gehärteter Stahl
경화강 (100K 이상) | Gehärteter Stahl (100 K↑)

배터리에서 냉각수가 새면 불안정해져 열폭주 위험이 있다. 열화상 카메라로 배터리 온도를 확인할 것 | WENN KÜHLMITTEL AUS DER BATTERIE AUSTRITT, KANN DIESES INSTABIL WERDEN UND ES BESTEHT DAS RISIKO EINER THERMISCHEN DURCHGEHREAKTION. TEMPERATUR DER BATTERIE MIT WÄRMEBILDKAMERA ÜBERPRÜFEN.
배터리에서 냉각수가 새면 불안정해져 온도가 급격히 오를 위험이 있다. 열화상 카메라로 배터리 온도를 확인할 것 | WENN KÜHLMITTEL AUS DEM BATTERIEPAKET AUSLÄUFT, KANN ES INSTABIL WERDEN UND ES BESTEHT DIE GEFAHR EINES RAPIDEN TEMPERATURANSTIEGS. TEMPERATUR DES BATTERIEPAKETS MIT EINER WÄRMEBILDKAMERA PRÜFEN.
다량의 물을 사용할 것 | Große Menge Wasser verwenden | Viel Wasser zum Löschen verwenden
다량의 맑은 물을 사용할 것 | USE LARGE AMOUNTS OF PURE WATER
배터리 재발화 주의! | RÜCKZÜNDUNGSGEFAHR DURCH BATTERIE! | BATTERIERÜCKZÜNDUNG!
배터리 재발화·지연 발화 위험! | POTENTIAL RISK OF BATTERY RE-IGNITION / DELAYED IGNITION!
고전압 배터리에 많은 물을 뿌리기 어려우면 스스로 다 타도록 두는 것을 권장한다 | If it is difficult to apply copious amounts of water to the high voltage battery, it is recommended to allow the high voltage battery to burn itself out.
보닛과 트렁크 문이 튀어 나갈 위험 | Gefahr einer Raketenwirkung von Motorhaube und Heckklappe. | Risiko, dass Motorhaube und Heckklappe plötzlich nach oben schnellen. | Risiko, dass Motorhaube und Kofferraumklappe plötzlich nach oben schnellen
온도압력방출장치(TPRD)는 110℃에서 열린다(큰 쉭 소리). 화재 시 수소탱크에서 수소가 직접 방출된다. 이때 쉭 하는 소리나 굉음이 날 수 있고, 가득 찬 탱크가 비는 데 최대 60분이 걸릴 수 있다 | Temperature Pressure Release Device (TPRD) opens at the 110℃ (loud hissing noise). In the event of the fire, hydrogen will be released directly from the hydrogen tank. You may hear a hissing or a roaring sound as the hydrogen escapes, and it can take up to 60 minutes for a full tank to empty.
붉은 선으로 표시된 방출 위치에서 떨어질 것. 고압 수소 배관(방출·공급 배관 모두)을 자르지 말 것 | Stay clear of the vent location as indicated by the red lines. Avoid cutting into the hydrogen pressurized line (Both Vent and Processing line)
고전압 차단 스위치를 포함해 어떤 고전압 부품이나 케이블도 만지지 말 것. 감전 위험이 있다. 차량을 물 밖으로 꺼낸 뒤에만 작업할 것 | Berühren Sie keine Hochspannungskomponenten oder -kabel einschließlich des Hochspannungstrennschalters, da sonst die Gefahr eines Stromschlags besteht. Arbeiten Sie am Fahrzeug erst dann, wenn das Fahrzeug aus dem Wasser gezogen wurde. | Hochvoltkomponenten oder -kabel, einschließlich Hochvoltabschaltung, nicht berühren – Stromschlaggefahr. Arbeiten am Fahrzeug erst beginnen, nachdem das Fahrzeug aus dem Wasser geborgen wurde. | Hochspannungskomponenten oder Kabel, einschließlich Hochspannungsabschaltung nicht berühren – Stromschlaggefahr. Arbeiten am Fahrzeug erst beginnen, nachdem das Fahrzeug aus dem Wasser gezogen wurde.
48V 부품이나 케이블을 만지지 말 것. 감전 위험이 있다. 차량을 물 밖으로 꺼낸 뒤에만 작업할 것 | Berühren Sie keine der 48-V-Komponenten oder Kabel, da sonst die Gefahr eines Stromschlags besteht. Arbeiten Sie am Fahrzeug erst dann, wenn das Fahrzeug aus dem Wasser gezogen wurde.
슬링(띠)으로 견인하지 말 것(1). 앞바퀴가 땅에 닿은 채 견인하지 말 것. 차량이 손상될 수 있다(2) | Hinweis: Nicht mit Gurten abschleppen (1). Schleppen Sie das Fahrzeug nicht mit den Vorderrädern auf dem Boden ab, da dies zu Schäden am Fahrzeug führen kann (2). | Hinweis: Nicht mit Abschleppschlingen abschleppen (1). Das Fahrzeug darf nicht abgeschleppt werden, während die Vorderräder den Boden berühren. Hierbei kann es zu Schäden am Fahrzeug kommen (2). | Notice : Do not tow with sling-type equipment (1). Do not tow the vehicle with the front wheels on the ground as this may cause damage to the vehicle (2).
견인할 때는 바퀴를 드는 견인차나 적재차를 쓸 것 | Hinweis: Die Nutzung von Radhebern oder Tiefladern wird empfohlen. Zum Abschleppen müssen Radheber oder ein Tieflader-Abschleppfahrzeug verwendet werden.
12V 배터리 접근 | Access to the 12V battery | Access to the 12 V battery
48V 배터리 접근 | Access to the 48V battery | Access to the 48 V battery
위치: 트렁크 안 | Location: in the trunk
48V 배터리는 다음 순서로 분리한다 | To disconnect 48V battery, follow steps:
시동을 끄고 약 10분 기다린다 | Wait about 10 minutes after you turn off the engine.
보닛 안 12V 배터리에서 케이블(−)을 분리한다 | Disconnect the (-) cable from 12V battery in the hood.
48V 배터리에서 12V 케이블(+)을 분리한다 | Disconnect the 12V (+) cable form 48V Battery pack. | Disconnect the 12V (+) cable from 48V Battery pack.
48V 케이블(−), 케이블(+)을 순서대로 분리한다 | Disconnect the 48V (-) cable and (+) cable in order.
BMS EXTN 배선을 분리한다 | Disconnect the BMS EXTN wire.
해제 레버를 당겨 보닛 잠금을 푼다. 보닛이 살짝 튀어 오른다 | Pull the release lever to unlatch the hood. The hood should pop open slightly. | Ziehen Sie den Entriegelungshebel zur Entriegelung der Motorhaube. Die Motorhaube sollte leicht aufspringen.
보닛을 살짝 들고 가운데 안쪽의 2차 잠금(1)을 위로 민 다음 보닛(2)을 들어 올린다 | Raise the hood slightly, push the secondary latch up (①) inside of the hood center and lift the hood (②)
트렁크를 열고 화물 덮개를 제거한다 | After opening the trunk, remove the luggage cover
고전압 배터리 차단 | Deaktivierung der Hochspannungsbatterie:
해제 레버를 당긴다 | Entriegelungshebel ziehen
보닛을 들어 올린다 | Motorhaube anheben
음극(−) 단자를 분리한다 | Minuspol (–) der Batterie abklemmen | Minusklemme (-) abklemmen
양극(+) 단자를 분리한다 | Pluspol (+) der Batterie abklemmen
도어 바깥 손잡이가 튀어나오지 않으면 앞쪽을 안으로 누른다 | Wenn der äußere Türgriff nicht herausspringt, drücken Sie die Vorderseite nach innen.
다른 차량과 안전거리(15m 이상)를 두고 보관할 것 | Store the vehicle at a safe distance (15 m (49.2 ft) or more) from other vehicles.
`;

export const DICT = new Map();
for (const line of T.split('\n')) {
  const [ko, ...src] = line.split('|').map(s => s.trim());
  for (const s of src) if (key(s)) DICT.set(key(s), ko);
}
