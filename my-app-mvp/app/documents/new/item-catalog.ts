export type CatalogEntry = { name: string; unit: string; category: string };

const catalogText = `
ROUTINE & MAJOR SERVICE
Engine oil|ltr
Oil filter|pc
Fuel filter|pc
Air cleaner|pc
Gear oil|ltr
Grease|kg
Brake fluid|tin
Steering hydraulic fluid|ltr
Distilled water|ltr
Coolant|ltr
Transmission oil|ltr
Timing belt|pc
Timing chain|pc
Timing chain guide|pc
Fan belt|pc
Tensioner bearing|pc
Semi pad seal|pc
Rocker cover gasket|pc
Front engine oil seal|pc
Rear engine oil seal|pc
Oil filter cap assembly|pc
Oil filter cap seal|pc
Cabin AC filter|pc
CLUTCH SYSTEM
Clutch plate (clutch disc)|pc
Clutch pressure plate (clutch cover)|pc
Clutch release bearing|pc
Pilot bearing|pc
Clutch master cylinder assembly|pc
Clutch slave cylinder assembly|pc
Clutch master cylinder kit|
Clutch slave cylinder kit|
Clutch fluid flexible pipe|pc
Clutch fluid reservoir cap|pc
Clutch fork|pc
Clutch fork knob|pc
Clutch pedal return spring|pc
Gearbox input shaft seal|pc
Clutch pedal bushings|pc
BRAKING SYSTEM
Brake pads|set
Brake linings|set
Brake shoes|set
Brake wheel cylinder assembly|pc
Brake master cylinder|pc
Brake disc|pc
Brake drum|pc
Brake master cylinder kit|
Brake wheel cylinder kit|
Brake caliper assembly|pc
Brake caliper kit|pc
Brake caliper bolt|pc
Brake fluid flexible pipe|pc
Brake fluid reservoir|pc
Brake fluid reservoir cap|pc
Brake pad lock|pc
Brake pad plate|pc
Brake disc skimming|pcs
Brake drum skimming|pcs
ABS sensor|pc
Brake booster|pc
Brake proportioning valve|pc
ABS control module|pc
STEERING SYSTEM
Steering box assembly|pc
Steering box repair kit|pc
Steering hydraulic pump|pc
Tie rod ends|set
Drag link|pc
Idler arm|pc
Drop arm|pc
Track rod|pc
Pitman arm|pc
Control arm bush|pc
Radius arm bush|pc
Steering damper|pc
Steering stopper|pc
Wheel alignment|
Wheel balance|
Steering column|pc
Universal joint|pc
Steering hydraulic pipe|pc
Swivel pin|pc
Swivel pin bearing|pc
Swivel pin seal|pc
Steering hydraulic reservoir tank|pc
Steering hydraulic reservoir cap|pc
Knuckle seal|pc
Steering rack|pc
Steering rack rubber boot|pc
Differential crown wheel and pinion|pc
Differential carrier assembly|pc
Rear axle shaft|pc
Front axle shaft joint (CV joint)|pc
TRANSMISSION SYSTEM
Front drive shaft|pc
Front drive shaft rubber boot|pc
Propeller shaft centre bearing|pc
Propeller shaft cross bearing|pc
Propeller shaft universal joint (York)|pc
Wheel hub|pc
Wheel hub bearing|pc
Wheel hub seal|pc
Wheel nut|pc
Wheel stud|pc
SUSPENSION SYSTEM
Front shock absorbers|pc
Rear shock absorbers|pc
Front shock absorber bush|pc
Rear shock absorber bush|pc
Main leaf spring|pc
Spring bush (rubber)|pc
Spring bush (metallic)|pc
Spring centre bolt|pc
Spring pin|pc
Leaf spring|pc
Coil spring|pc
Stabiliser bushes|pc
Stabiliser bar clamp|pc
Shackle pin|pc
Shackle pin bush|pc
Stabiliser link|pc
Stabiliser link bush|pc
Upper ball joint|pair
Lower ball joint|pair
Engine mounting|pc
Gearbox mounting|pc
Wishbone plate|pc
Exhaust mounting|pc
Exhaust clamp|pc
U-bolt|pc
Bumper stopper|pc
Lower suspension bushes|pcs
Upper suspension bushes|pcs
FUEL SYSTEM
Fuel injection pump|pc
Fuel high-pressure pump|pc
Injector pump service|pc
Injector nozzles|pc
Electric injector nozzles|pcs
Injector nozzle washers|set
Fuel lift pump|pc
Fuel primer pump|pc
Heater plugs|pcs
Fuel tank|pc
Fuel tank cap|pc
Fuel tank sensor unit|pc
Fuel rail|pc
Common rail pressure sensor|pc
Fuel filter housing|pc
ELECTRICAL SYSTEM
Headlamp|pc
Fender indicator|pc
Tailgate brake light|pc
Flasher unit|pc
Rear light|pc
Horn|pc
Horn relay|pc
Self starter assembly|pc
Self starter brush|set
Self starter brush holder|pc
Self starter armature|pc
Alternator assembly|pc
Alternator brush|set
Alternator regulator|pc
Alternator rectifier|pc
Engine temperature sensor|pc
Wiper motor|pc
Heater timer|pc
Battery terminal|pair
AC compressor pump|pc
AC filter|pc
AC condenser|pc
AC evaporator|pc
AC oil|ltr
AC O-ring|pc
Heater core|pc
Blower motor|pc
Blower motor resistor|pc
Headlamp bulb|pc
Indicator bulb|pc
Parking bulb|pc
Brake bulb|pc
Brake switch|pc
Oil pressure switch|pc
Speedometer sensor|pc
Speedometer cable|pc
Fuse box assembly|pc
Crankshaft position sensor|pc
Camshaft position sensor|pc
Body control module|pc
Engine control unit|pc
Relay|pc
Knock sensor|pc
BODY & OTHER ITEMS
Battery clamp|pc
Bonnet|pc
Bonnet stopper|pc
Cabin bush|pc
Cabin lift pump|pc
Cabin lift pump kit|
Cylinder head gasket|pc
Differential oil drain plug|pc
Door dust seal rubber|pc
Door glass|pc
Door glass machine|pc
Door glass switch|pc
Door glass main switch|pc
Door lock|pc
Engine fan|pc
Engine oil drain plug|pc
Engine sump drain plug|pc
Fog light|pc
Front windscreen|pc
Gearbox oil drain plug|pc
Mudguard|pc
Radiator assembly|pc
Radiator bottom tank part|pc
Radiator cap|pc
Radiator hose pipe|pc
Radiator mounting|pc
Radiator top tank part|pc
Rear reflector|pair
Rear view mirror|pc
Rear view mirror glass|pc
Spare tyre winch|pc
Valve cover gasket|pc
Valve seal|pc
Water pump|pc
Wiper blades|pair
Wiper water reservoir tank|pc
Tyre rim|pc
Front body grille|pc
Instrument cluster|pc
Airbag module|pc
Door hinges|pc
Seat belt|pc
`;

const sections: CatalogEntry[] = [];
let currentCategory = "";
for (const row of catalogText.trim().split("\n")) {
  const separator = row.indexOf("|");
  if (separator < 0) {
    currentCategory = row.trim();
    continue;
  }
  const name = row.slice(0, separator).trim();
  if (!name) continue;
  sections.push({ name, unit: row.slice(separator + 1).trim(), category: currentCategory });
}

export const itemCatalog = sections;
