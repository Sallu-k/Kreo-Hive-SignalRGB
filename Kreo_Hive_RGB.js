// Kreo Hive RGB (EVision V2, USB 320F:5055) for SignalRGB. Key map checked on hardware 2026-12-14 (82 keys).
// Protocol: EVision V2 "dynamic colours" (cmd 0x12) as documented by OpenRGB; see docs/protocol.md.
// Install: copy to Documents\WhirlwindFX\Plugins, restart SignalRGB. See README.md.
// https://github.com/Sallu-k/Kreo-Hive-SignalRGB  -  License: GPL-2.0-or-later
export function Name() { return "Kreo Hive RGB"; }
export function VendorId() { return 0x320F; }
export function ProductId() { return [0x5055]; }
export function Publisher() { return "game-lighting (community)"; }
export function Size() { return [15, 6]; }
export function DefaultPosition() { return [10, 100]; }
export function DefaultScale() { return 8.0; }
export function DeviceType() { return "keyboard"; }
export function Validate(endpoint) {
	return endpoint.interface === 1 && endpoint.usage_page === 0xFF1C && endpoint.usage === 0x0092;
}
/* global shutdownColor:readonly LightingMode:readonly forcedColor:readonly */
export function ControllableParameters() {
	return [
		{property:"shutdownColor", group:"lighting", label:"Shutdown Color", type:"color", default:"#000000"},
		{property:"LightingMode", group:"lighting", label:"Lighting Mode", type:"combobox", values:["Canvas", "Forced"], default:"Canvas"},
		{property:"forcedColor", group:"lighting", label:"Forced Color", type:"color", default:"#009bde"},
	];
}

// [name, x, y, slot]: x/y = position on the 15x6 grid, slot = LED slot in the keyboard (checked on hardware)
const KEYS = [
	["Esc",0,0,0],["F1",1,0,8],["F2",2,0,16],["F3",3,0,24],["F4",4,0,32],["F5",5,0,40],["F6",6,0,48],["F7",7,0,56],
	["F8",8,0,64],["F9",9,0,72],["F10",10,0,80],["F11",11,0,88],["F12",12,0,96],["Del",13,0,104],
	["`",0,1,1],["1",1,1,9],["2",2,1,17],["3",3,1,25],["4",4,1,33],["5",5,1,41],["6",6,1,49],["7",7,1,57],["8",8,1,65],
	["9",9,1,73],["0",10,1,81],["-",11,1,89],["=",12,1,97],["Backspace",13,1,105],["Ins",14,1,114],
	["Tab",0,2,2],["Q",1,2,10],["W",2,2,18],["E",3,2,26],["R",4,2,34],["T",5,2,42],["Y",6,2,50],["U",7,2,58],["I",8,2,66],
	["O",9,2,74],["P",10,2,82],["[",11,2,90],["]",12,2,98],["\\",13,2,106],["End",14,2,115],
	["Caps",0,3,3],["A",1,3,11],["S",2,3,19],["D",3,3,27],["F",4,3,35],["G",5,3,43],["H",6,3,51],["J",7,3,59],["K",8,3,67],
	["L",9,3,75],[";",10,3,83],["'",11,3,91],["Enter",12,3,107],["PgUp",14,3,123],
	["LShift",0,4,4],["Z",1,4,20],["X",2,4,28],["C",3,4,36],["V",4,4,44],["B",5,4,52],["N",6,4,60],["M",7,4,68],
	[",",8,4,76],[".",9,4,84],["/",10,4,92],["RShift",11,4,108],["Up",13,4,116],["PgDn",14,4,122],
	["LCtrl",0,5,5],["LWin",1,5,13],["LAlt",2,5,21],["Space",5,5,45],["RAlt",9,5,77],["Fn",10,5,124],["RCtrl",11,5,101],
	["Left",12,5,109],["Down",13,5,117],["Right",14,5,125],
];
const USED = KEYS.filter(k => k[3] !== null);
export function LedNames() { return USED.map(k => k[0]); }
export function LedPositions() { return USED.map(k => [k[1], k[2]]); }

let mapSize = 128;
let allowed = true; // false when the device is not a Kreo Hive (another EVision board with the same USB ID)
let lastSend = 0;
let lastFrame = "";

function packet(cmd, offset, data) {
	const b = new Array(64).fill(0);
	b[0] = 0x04; b[3] = cmd; b[4] = data.length; b[5] = offset & 0xFF; b[6] = (offset >> 8) & 0xFF;
	for (let i = 0; i < data.length; i++) b[8 + i] = data[i];
	let cs = 0; for (let i = 3; i < 64; i++) cs += b[i];
	b[1] = cs & 0xFF; b[2] = (cs >> 8) & 0xFF;
	return b;
}
function query(cmd, offset, data) {
	device.write(packet(cmd, offset, data), 64);
	device.read([0x04], 64, 10); // drain the keyboard's reply, as OpenRGB does
}
function hexToRgb(h) { const r = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h); return [parseInt(r[1],16), parseInt(r[2],16), parseInt(r[3],16)]; }

export function Initialize() {
	// 320F:5055 is a generic EVision ID. Only drive boards that call themselves Kreo / Hive.
	const info = typeof device.getDeviceInfo === "function" ? device.getDeviceInfo() : null;
	const product = info && info.product ? String(info.product) : "";
	if (product && !/kreo|hive/i.test(product)) {
		allowed = false;
		device.log("Kreo Hive RGB plugin: '" + product + "' is not a Kreo Hive, leaving it alone.", {toFile: true});
		return;
	}
	device.write(packet(0x03, 0, new Array(7).fill(0)), 64);
	const r = device.read([0x04], 64, 50);
	if (r && r.length > 13 && r[13] > 0) { mapSize = r[13]; }
	device.log("Kreo Hive RGB: product '" + product + "', map_size " + mapSize, {toFile: true});
}

function sendColors(override) {
	const buf = new Array(mapSize * 3).fill(0);
	for (const k of USED) {
		const c = override ? hexToRgb(override) : (LightingMode === "Forced" ? hexToRgb(forcedColor) : device.color(k[1], k[2]));
		if (k[3] < mapSize) { buf[k[3]*3] = c[0]; buf[k[3]*3+1] = c[1]; buf[k[3]*3+2] = c[2]; }
	}
	const sig = buf.join(",");
	const now = Date.now();
	if (sig === lastFrame && now - lastSend < 150) { return; } // only resend unchanged frames as keep-alive
	for (let off = 0; off < buf.length; off += 56) { query(0x12, off, buf.slice(off, off + 56)); }
	lastFrame = sig; lastSend = now;
}

export function Render() { if (allowed) { sendColors(); } }
export function Shutdown(suspend) {
	if (!allowed) { return; }
	sendColors(suspend ? "#000000" : shutdownColor);
	query(0x13, 0, []); // end dynamic colours: keyboard returns to its own effect
}
