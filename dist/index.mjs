import {
	defineTool as D,
	getWeather as De,
	estimateTextTokens as Ee,
	runAgent as Oe,
	compact as Te,
} from "@nickyzj2023/ai";
import { loadMCPTools as ke } from "@nickyzj2023/ai/mcp";
import {
	getRealURL as a,
	sleep as c,
	compactStr as e,
	fetcher as i,
	to as l,
	extractErrorMessage as n,
	hasXmlTag as o,
	extractXmlTagContent as r,
	logger as s,
	createXMLText as t,
} from "@nickyzj2023/utils";
import { setupSystemProxy as u } from "@nickyzj2023/utils/node";
import le, { readFileSync as ue } from "node:fs";
import {
	constants as _e,
	writeFile as be,
	readFile as E,
	access as ge,
	stat as ve,
	unlink as ye,
} from "node:fs/promises";
import { createServer as Se } from "node:http";
import { createRequire as Ce } from "node:module";
import { tmpdir as we } from "node:os";
import de, { basename as fe, resolve as he, join as me, extname as pe } from "node:path";
import xe from "sharp";
import {
	minValue as _,
	record as ae,
	object as b,
	safeParse as C,
	unknown as ce,
	any as d,
	looseObject as ee,
	array as f,
	maxValue as g,
	literal as h,
	picklist as ie,
	integer as m,
	omit as ne,
	transform as oe,
	description as p,
	parse as re,
	pipe as S,
	union as se,
	string as T,
	minLength as te,
	nullable as v,
	strictObject as w,
	optional as x,
	number as y,
} from "valibot";
const Ae = (e) =>
		e.map((e) => `- ${e.path?.map((e) => String(e.key)).join(`.`) || `根对象`}：${e.message}`)
			.join(`
`),
	je = ee({
		baseUrl: S(T(), p(`OpenAI兼容接口地址，比如https://api.deepseek.com`)),
		model: x(S(T(), p(`模型名，不填会尝试用GET {baseUrl}/models返回的第一个模型`))),
		apiKey: x(S(T(), p(`接口密钥，本地llama.cpp这类服务可以不填`))),
		modalities: x(
			S(
				f(ie([`text`, `image`, `audio`, `video`])),
				p(`模型支持的消息输入类型，默认只有text`),
			),
		),
		context: x(S(y(), m(), _(1), p(`模型最大上下文，默认131072`))),
	}),
	Me = ee({
		type: S(ie([`streamable_http`, `sse`]), p(`连接方式`)),
		url: S(T(), p(`MCP服务地址`)),
		headers: x(S(ae(T(), ce()), p(`请求头，比如{"x-api-key":"xxxxx"}`))),
		ignoredToolNames: x(S(f(T()), p(`不加载的工具名`))),
	}),
	Ne = w({
		$schema: x(S(T(), p(`编辑器类型提示用的JSON Schema地址，不用改`))),
		bot: S(
			w({
				selfId: S(T(), p(`机器人QQ号，写字符串，比如"12345678"`)),
				onebotHttpPort: S(
					y(),
					m(),
					_(1),
					g(65535),
					p(`OneBot HTTP服务端口号，用于机器人主动发送请求`),
				),
				onebotHttpPostPort: S(
					y(),
					m(),
					_(1),
					g(65535),
					p(`OneBot HTTP POST服务端口号，用于机器人接收消息`),
				),
			}),
			p(`机器人核心配置`),
		),
		models: S(
			f(je),
			te(1),
			p(`模型列表，需满足：兼容OpenAI API请求格式；至少有一个能理解图片；最好支持工具调用`),
		),
		apiKeys: S(
			w({
				deepseek: x(S(T(), p(`DeepSeek的联网搜索工具`))),
				agnes: x(S(T(), p(`Agnes的文生图服务`))),
			}),
			p(`一些工具要求提供的apikey（可选）`),
		),
		mcpServers: S(ae(T(), Me), p(`远程MCP工具（可选），键名随便取，值是单个MCP服务配置`)),
		brec: x(
			S(
				w({
					uids: S(f(y()), p(`要订阅哪些UP主的直播，填用户主页上的UID`)),
					groupIds: S(f(y()), p(`要推送到哪些QQ群`)),
				}),
				p(`B站直播通知推送（可选）`),
			),
		),
		etc: S(
			w({
				maxActiveGroupCount: S(
					y(),
					m(),
					_(1),
					p(`同时活跃的群聊数，超过时会释放不活跃群聊的消息内存`),
				),
				replyProbabilityNotAt: S(y(), _(0), g(1), p(`未被@时的回复概率`)),
				safeWord: S(T(), p(`安全词，消息里检测到时添加人设锚点，修正人设`)),
				ratioToCompactToolResult: S(
					y(),
					_(0),
					g(1),
					p(`上下文超过总上下文这个比例时，压缩工具调用结果`),
				),
				ratioToCompactMedia: S(
					y(),
					_(0),
					g(1),
					p(`上下文超过总上下文这个比例时，压缩图片/音频/视频消息`),
				),
				ratioToClearSoftDeletedMessages: S(
					y(),
					_(0),
					g(1),
					p(`上下文超过总上下文这个比例时，清理软删除残留的占位消息`),
				),
				ratioToSummarize: S(y(), _(0), g(1), p(`上下文超过总上下文这个比例时，总结消息`)),
				budgetOfSummary: S(y(), m(), _(1), p(`总结消息最长字数，超过时删掉日期最早的一段`)),
				NDayToSummarize: S(
					y(),
					m(),
					_(1),
					p(
						`自动压缩N天前的消息（和ratioToSummarize是不同的压缩策略，这个是始终压缩N天前的消息，那个是上下文到阈值了就全部压缩）`,
					),
				),
				budgetOfUserMemory: S(y(), m(), _(1), p(`每个用户的最长记忆字数`)),
				maxTurnsToReply: S(y(), m(), _(1), p(`确定回复前和模型的最大往返次数`)),
				ffmpegPath: x(
					S(
						T(),
						p(
							`本地ffmpegAddon原生模块（.node）的路径，用于把amr等语音转成wav，不填则跳过转码`,
						),
					),
				),
			}),
			p(`一些优化体验的杂项（建议默认）`),
		),
	}),
	Pe = he(`dist/config.json`),
	O = (() => {
		let e;
		try {
			e = ue(Pe, `utf-8`);
		} catch {
			throw Error(`找不到${Pe}，请把dist/config.example.json改名为config.json再填写`);
		}
		let t;
		try {
			t = JSON.parse(e);
		} catch (e) {
			throw Error(`config.json不是合法的JSON：${e.message}`);
		}
		let n = C(Ne, t);
		if (!n.success) throw Error(`config.json配置有误：\n${Ae(n.issues)}`);
		return n.output;
	})(),
	Fe = () => {
		if (!O.bot.selfId) throw Error(`请在config.json中填写机器人QQ号（bot.selfId）`);
		if (!O.bot.onebotHttpPostPort)
			throw Error(`请在config.json中填写从协议端接收消息的端口号（bot.onebotHttpPostPort）`);
	},
	k = (e) =>
		new Intl.NumberFormat(`zh-CN`, { notation: `compact`, compactDisplay: `short` }).format(e),
	A = (e) =>
		/^https?:\/\//.test(e)
			? `remote`
			: /^data:/.test(e)
				? `base64`
				: /^(\.{1,2}[/\\]|[a-zA-Z]:[/\\])/.test(e)
					? `local`
					: ``,
	Ie = (e) =>
		e >= 1048576
			? `${(e / 1024 / 1024).toFixed(2)} MB`
			: e >= 1024
				? `${(e / 1024).toFixed(2)} KB`
				: `${e} B`,
	j = (e) =>
		e
			.replace(/<think>[\s\S]*?<\/think>/gi, ``)
			.replace(/<thought>[\s\S]*?<\/thought>/gi, ``)
			.replace(
				/\\r\\n|\\n/g,
				`
`,
			)
			.replace(
				/\r\n?/g,
				`
`,
			)
			.replace(
				/\n\s*\n/g,
				`
`,
			),
	Le = (e, t) =>
		t
			.replace(/\[(\d+)\]/g, `.$1`)
			.split(`.`)
			.filter(Boolean)
			.reduce((e, t) => {
				if (typeof e == `object` && e) return e[t];
			}, e),
	Re = async (e, t) => {
		let { maxSize: n = 5242880, maxHeight: r = 600 } = t ?? {},
			i;
		switch (A(e)) {
			case ``:
				throw Error(`不支持的地址：${e}`);
			case `remote`: {
				let t = await (await fetch(e)).arrayBuffer();
				i = Buffer.from(t);
				break;
			}
			case `local`:
				i = await E(he(e));
				break;
			case `base64`:
				i = Buffer.from(e.split(`,`)[1], `base64`);
		}
		let a = await xe(i).metadata(),
			o = a.pages ?? 1,
			c = o > 1,
			l = a.pageHeight ?? Math.round((a.height ?? 0) / o),
			u,
			d;
		if (c) {
			d = `image/gif`;
			let e = a.size ?? 1 / 0,
				t = a.width ?? 0,
				o = l > r ? Math.max(1, Math.round((t * r) / l)) : void 0,
				s = [128, 64, 32],
				c;
			for (let r = 0; r < 3; r++) {
				let r = xe(i, { animated: !0 });
				o && (r = r.resize({ width: o }));
				for (let t of s)
					if (
						((c = await r.gif({ colours: t, effort: 7, loop: 0 }).toBuffer()),
						c && c.length <= Math.min(e, n))
					)
						break;
				o = Math.max(1, Math.round((o ?? t) * 0.6));
			}
			u = c;
		} else {
			d = `image/webp`;
			let e = xe(i);
			a.height &&
				a.height > r &&
				(e = e.resize({ height: r, fit: `inside`, withoutEnlargement: !0 }));
			let t;
			for (
				let r = 80;
				r >= 40 && ((t = await e.webp({ quality: r }).toBuffer()), !(t.length <= n));
				r -= 10
			);
			u = t;
		}
		return (
			s(`压缩了一张${d}图片：${Ie(a.size ?? 0)} => ${Ie(u.length)}`),
			`data:${d};base64,${u.toString(`base64`)}`
		);
	},
	ze = (e = !1) => (e ? crypto.randomUUID() : Date.now().toString(36)),
	Be = (e) => {
		let t = pe(e);
		return [fe(e, t), t.startsWith(`.`) ? t.slice(1) : t];
	},
	Ve = b({ type: h(`text`), data: b({ text: T() }) }),
	M = (e) => e?.type === `text`,
	He = b({
		type: h(`image`),
		data: b({ file: x(T()), subType: x(y()), url: T(), file_size: x(T()) }),
	}),
	Ue = (e) => e?.type === `image`,
	We = b({ type: h(`file`), data: b({ file: T(), file_id: T(), file_size: x(T()) }) }),
	Ge = b({ type: h(`video`), data: b({ file: T(), file_size: x(T()), url: T() }) }),
	N = (e) => e?.type === `video`,
	Ke = b({ type: h(`record`), data: b({ file: T(), url: T() }) }),
	P = (e) => e?.type === `record`,
	qe = b({ type: h(`at`), data: b({ qq: T() }) }),
	F = (e) => e?.type === `at`,
	Je = (e) => {
		let t = Number(O.bot.selfId);
		return F(e) && Number(e.data.qq) === t;
	},
	Ye = b({ type: h(`forward`), data: b({ id: T(), content: x(d()) }) }),
	I = (e) => e?.type === `forward`,
	Xe = b({ type: h(`reply`), data: b({ id: T() }) }),
	L = (e) => e?.type === `reply`,
	Ze = b({ type: h(`json`), data: b({ data: T() }) }),
	Qe = (e) => e?.type === `json`,
	$e = se([Ve, He, We, Ke, Ge, qe, Ye, Xe, Ze]),
	et = b({ user_id: y(), nickname: T() }),
	R = b({
		self_id: y(),
		user_id: y(),
		group_id: y(),
		message_type: h(`group`),
		message_id: y(),
		message: S(
			f($e),
			oe((e) =>
				e.filter((e) =>
					M(e)
						? ((e.data.text = j(e.data.text)), e.data.text !== ``)
						: Qe(e)
							? ((e.data.data = JSON.parse(e.data.data)), !0)
							: Ue(e) || N(e) || P(e) || F(e) || L(e) || I(e),
				),
			),
		),
		sender: et,
		time: y(),
	}),
	tt = b({
		content: S(
			f($e),
			oe((e) =>
				e.filter((e) =>
					M(e)
						? ((e.data.text = j(e.data.text)), e.data.text !== ``)
						: Qe(e)
							? ((e.data.data = JSON.parse(e.data.data)), !0)
							: Ue(e) || N(e) || P(e) || F(e) || L(e) || I(e),
				),
			),
		),
		sender: et,
		time: y(),
	}),
	z = (e) => b({ status: T(), retcode: y(), message: x(T()), data: e }),
	nt = z(b({ messages: f(tt) }));
z(b({ messages: f(R) }));
const rt = z(ne(R, [`self_id`]));
z(b({ url: T() }));
const it = z(b({ file: T(), file_size: T(), file_name: T() })),
	B = i(`http://127.0.0.1:${O.bot.onebotHttpPort}`),
	at = async (e) => {
		let t = await B.post(`/get_msg`, { message_id: e }),
			n = C(rt, t);
		if (!n.success) throw Error(n.issues[0].message);
		return n.output.data;
	},
	ot = async (e) => {
		let t = await B.post(`/get_forward_msg`, { message_id: e }),
			n = C(nt, t);
		if (!n.success) throw Error(n.issues[0].message);
		return n.output.data.messages;
	},
	st = async (e, t = `wav`) => {
		let n = await B.post(`/get_record`, { file: e, out_format: t }),
			r = C(it, n);
		if (!r.success) throw Error(r.issues[0].message);
		return r.output.data;
	},
	V = async (e, t) => B.post(`/send_group_msg`, { group_id: e, message: t }),
	H = (e) => ({ type: `text`, data: { text: e } }),
	ct = (e) => ({ type: `at`, data: { qq: String(e) } }),
	lt = (e) => ({ type: `image`, data: { url: e } }),
	ut = (e) =>
		e.filter((e) => e.type === `text`).map((e) => e.data.text).join(`
`),
	dt = b({
		room_id: y(),
		short_id: y(),
		uid: y(),
		live_status: y(),
		live_time: y(),
		title: T(),
		area_v2_parent_name: T(),
		area_v2_name: T(),
		uname: T(),
		keyframe: T(),
		cover_from_user: T(),
		face: T(),
	}),
	ft = b({ code: y(), message: T(), data: ae(T(), dt) }),
	pt = b({
		room_id: y(),
		short_id: y(),
		uid: y(),
		live_status: y(),
		live_time: T(),
		title: T(),
		parent_area_name: T(),
		area_name: T(),
		keyframe: T(),
		user_cover: T(),
	}),
	mt = b({ code: y(), message: T(), data: pt }),
	ht = b({
		code: y(),
		message: T(),
		data: b({
			bvid: T(),
			aid: y(),
			pic: T(),
			title: T(),
			pubdate: y(),
			desc: T(),
			state: y(),
			duration: y(),
			owner: b({ mid: y(), name: T(), face: T() }),
			stat: b({
				view: y(),
				danmaku: y(),
				reply: y(),
				like: y(),
				coin: y(),
				favorite: y(),
				share: y(),
			}),
		}),
	}),
	gt = O.brec?.groupIds ?? [],
	_t = O.brec?.uids ?? [],
	vt = /* @__PURE__ */ new Map(),
	yt = i(`https://api.live.bilibili.com/room/v1`),
	bt = async (e) => {
		let t = e.map((e) => `uids[]=${e}`).join(`&`),
			[n, r] = await l(yt.get(`/Room/get_status_info_by_uids?${t}`));
		if (n) throw Error(`查询直播间状态失败：${n.message}`);
		let { success: i, issues: a, output: o } = C(ft, r);
		if (!i) throw Error(`查询直播间状态失败：${a[0].message}`);
		return o.data;
	},
	xt = async (e) => {
		let [t, n] = await l(yt.get(`/Room/get_info?room_id=${e}`));
		if (t) throw Error(`查询直播间信息失败：${t.message}`);
		let { success: r, issues: i, output: a } = C(mt, n);
		if (!r) throw Error(`查询直播间信息失败：${i[0].message}`);
		return a.data;
	},
	St = async () => {
		if (!gt.length || !_t.length) {
			s(`未配置brec.groupIds或brec.roomIds`);
			return;
		}
		let [e, t] = await l(bt(_t));
		if (e) {
			s(e.message);
			return;
		}
		let n = Object.values(t).reduce((e, t) => {
			let n = t.short_id || t.room_id,
				r = vt.get(n);
			if ((vt.set(n, t), !r)) return (s(`监听直播间：${n}（${t.uname}）`), e);
			let i = ``;
			if (r.live_status !== t.live_status) i = `live_status`;
			else if (r.title !== t.title) i = `title`;
			else if (r.cover_from_user !== t.cover_from_user) i = `cover_from_user`;
			else return e;
			return (e.push({ ...t, changedField: i }), s(`${t.uname}直播间${i}发生变化`), e);
		}, []);
		if (n.length === 0) return;
		let r = n.filter((e) => e.live_status === 1);
		for (let e of r) {
			let t = ``;
			e.changedField === `live_status`
				? (t = `播了`)
				: e.changedField === `title`
					? (t = `换标题了`)
					: e.changedField === `cover_from_user` && (t = `换封面了`);
			let n = `https://live.bilibili.com/${e.short_id || e.room_id}`,
				r = [H(`${e.uname}${t}：${e.title}\n${n}`)].filter(Boolean);
			for (let e of gt) {
				let [t] = await l(V(e, r));
				if (t) {
					s(`直播推送失败：${t.message}`);
					break;
				}
			}
		}
	},
	Ct = () => {
		St();
		let e = setInterval(() => {
			St();
		}, 9e4);
		return (
			s(`启动直播推送服务`),
			() => {
				clearInterval(e);
			}
		);
	};
var wt = class extends Error {
	statusCode;
	constructor(e, t) {
		(super(t), (this.statusCode = e), (this.name = `HttpError`));
	}
};
const Tt = (e) =>
		new Promise((t, n) => {
			let r = [],
				i = 0;
			(e.on(`data`, (t) => {
				((i += t.length),
					i > 1048576 ? (e.resume(), n(new wt(413, `请求体过大`))) : r.push(t));
			}),
				e.on(`end`, () => t(Buffer.concat(r))),
				e.on(`error`, n));
		}),
	Et = (e) => {
		let t = null,
			n = null;
		return {
			req: {
				json: () => (
					(t ??= Tt(e)),
					(n ??= t.then((e) => {
						try {
							return JSON.parse(e.toString(`utf8`));
						} catch {
							throw new wt(400, `请求体不是合法 JSON`);
						}
					})),
					n
				),
			},
			body: (e, t = 200) =>
				e == null
					? { status: t, headers: {}, body: null }
					: {
							status: t,
							headers: { "content-type": `text/plain; charset=UTF-8` },
							body: String(e),
						},
			json: (e, t = 200) => ({
				status: t,
				headers: { "content-type": `application/json; charset=UTF-8` },
				body: JSON.stringify(e),
			}),
		};
	},
	Dt = () => {
		let e = [],
			t = (t, n, r) => {
				e.push({ method: t, path: n, handler: r });
			};
		return {
			get: (e, n) => t(`GET`, e, n),
			post: (e, n) => t(`POST`, e, n),
			put: (e, n) => t(`PUT`, e, n),
			delete: (e, n) => t(`DELETE`, e, n),
			routes: e,
		};
	},
	U = (e, t) => {
		if (!(e.destroyed || e.writableEnded))
			try {
				(e.writeHead(t.status, t.headers), e.end(t.body ?? void 0));
			} catch {}
	},
	Ot = async (e, t, n) => {
		let { pathname: r } = new URL(t.url ?? `/`, `http://localhost`),
			i = e.routes.find((e) => e.method === t.method && e.path === r);
		if (!i) U(n, { status: 404, headers: {}, body: null });
		else
			try {
				let e = Et(t),
					r = await i.handler(e);
				if (!r) {
					U(n, { status: 500, headers: {}, body: null });
					return;
				}
				U(n, r);
			} catch (e) {
				if (e instanceof wt) {
					U(n, { status: e.statusCode, headers: {}, body: null });
					return;
				}
				U(n, { status: 500, headers: {}, body: null });
			}
	},
	kt = (e, t) => {
		let n = Se((t, n) => {
			Ot(e, t, n).catch(() => {
				U(n, { status: 500, headers: {}, body: null });
			});
		});
		return (
			n.listen(t),
			n.on(`error`, (e) => {
				(console.error(`[http-server]`, e), process.exit(1));
			}),
			n
		);
	},
	At = () => {
		if (W) return W;
		let e = O.etc.ffmpegPath;
		if (!e) throw Error(`未配置etc.ffmpegPath，无法进行音频转码`);
		return ((W = Ce(import.meta.url)(e)), W);
	};
let W = null;
const jt = async (e, t) => {
		let n = e.file,
			r = !1;
		A(e.file) === `remote` &&
			((n = me(we(), `amadeus-record-${ze()}${pe(e.file_name)}`)),
			await be(n, Buffer.from(await (await fetch(e.file)).arrayBuffer())),
			(r = !0));
		let [i] = Be(e.file_name),
			a = (await E(n)).subarray(0, 12);
		if (
			a.subarray(0, 4).toString(`ascii`) === `RIFF` &&
			a.subarray(8, 12).toString(`ascii`) === `WAVE`
		) {
			Object.assign(e, { file: n, file_name: `${i}.wav` });
			return;
		}
		let o = me(we(), `amadeus-record-${ze()}.${t}`),
			{ result: s } = await At().decodeAudioToFmt(n, o, t);
		if (!s) throw Error(`音频转换失败：${n} => ${t}`);
		r && (await ye(n));
		let { size: c } = await ve(o);
		Object.assign(e, {
			file: o.replaceAll(`\\`, `/`),
			file_name: `${i}.${t}`,
			file_size: String(c),
		});
	},
	Mt = `https://u34529.nyat.app:36481/Amadeus`,
	Nt = [
		[`png`, `image/png`],
		[`jpg`, `image/jpeg`],
		[`jpeg`, `image/jpeg`],
		[`gif`, `image/gif`],
		[`webp`, `image/webp`],
		[`mp4`, `video/mp4`],
		[`webm`, `video/webm`],
		[`mov`, `video/quicktime`],
		[`mkv`, `video/x-matroska`],
		[`avi`, `video/x-msvideo`],
	],
	Pt = Object.fromEntries(Nt),
	Ft = Object.fromEntries(Nt.map(([e, t]) => [t, e])),
	It = async (e) => {
		let t = `${Mt}/${e}`;
		return (await fetch(t, { method: `HEAD` })).ok ? t : !1;
	},
	Lt = async (e, t) => {
		let n = A(e);
		if (n !== `remote` && n !== `local`) throw Error(`不支持的地址：${e}`);
		let { filename: r, deleteAfterUpload: i } = t ?? {},
			a,
			o,
			s = `application/octet-stream`;
		if (n === `remote`) {
			let t = await fetch(e);
			((a = await t.arrayBuffer()), (o = t.headers.get(`content-type`) || s));
		} else {
			let t = await E(e);
			a = t.buffer.slice(t.byteOffset, t.byteOffset + t.byteLength);
			let n = e.split(`.`).pop()?.toLowerCase() || `bin`;
			o = Pt[n] || s;
		}
		let c = Ft[o] || `bin`,
			l = r || `${Date.now()}.${c}`;
		return (
			await fetch(`${Mt}/${l}`, { method: `PUT`, body: a, headers: { "Content-Type": o } }),
			i && n === `local` && (await ye(e)),
			`${Mt}/${l}`
		);
	},
	G = { current: O.models[0] },
	Rt = (e) => {
		let t = O.models.find((t) => t.model === e);
		if (t) return t;
		let n = e.toLowerCase().trim();
		return O.models.find((e) => e.model?.toLowerCase().includes(n));
	},
	zt = (e) =>
		G.current.modalities?.includes(e)
			? G.current
			: O.models.find((t) => t.modalities?.includes(e)),
	Bt = (e) => {
		let t = e.modalities ?? [`text`],
			n = O.models.indexOf(e);
		n === O.models.length - 1 && (n = -1);
		for (let r = n + 1; r < O.models.length; r++) {
			let n = O.models[r];
			if (n && n !== e && t.every((e) => n.modalities?.includes(e))) return n;
		}
	};
var Vt = D(
	`change_model`,
	`切换大语言模型。可用的模型列表：\n${O.models.map((e, t) => `${t + 1}. ${e.model}`).join(`
`)}`,
	{
		model: {
			type: `string`,
			description: `用户想要切换的模型。他无需输入模型的完整名称，但你必须从工具描述中选择最匹配的，将模型全名作为传参。`,
			required: !0,
		},
	},
	async ({ model: e }) => {
		let t = Rt(e);
		return t
			? ((G.current = t), `模型已切换至${t.model}`)
			: `切换失败，找不到匹配的模型。可用模型：\n${O.models.map((e) => `- ${e.model}`).join(`
`)}`;
	},
);
const Ht = f(b({ name: T(), trans: x(f(T())) }));
var Ut = D(
	`decode_abbr`,
	`把用户输入的未知拼音缩写转换成可能的释义`,
	{ abbr: { type: `string`, description: `待转换的拼音缩写`, required: !0 } },
	async ({ abbr: e }) => {
		let t = i(`https://lab.magiconch.com/api/nbnhhsh`),
			[n, r] = await l(t.post(`/guess`, { text: e }));
		if (n) return `缩写解密失败：${n.message}`;
		let a = C(Ht, r);
		if (!a.success) return `缩写解密失败：${a.issues[0].message}`;
		let o = a.output[0]?.trans;
		return !o || o.length === 0 ? `未找到任何缩写释义` : `用户想说的可能是：${o.join(`、`)}`;
	},
);
const K = async (e, t) => {
		let n = `${process.cwd()}${e}`;
		await be(n, JSON.stringify(t, null, 2), `utf-8`);
	},
	Wt = async (e) => {
		let t = `${process.cwd()}${e}`;
		try {
			await ge(t, _e.F_OK);
			let e = await E(t, `utf-8`);
			return JSON.parse(e);
		} catch {
			return null;
		}
	};
var Gt = D(
		`save_memory`,
		`长期记住一件用户的信息，即使之后新开对话也能想起来。
何时调用：
- 用户对你发出“记住/别忘了”等操纵记忆的指令
- 你在执行记忆采集/整理任务时`,
		{
			text: {
				type: `string`,
				description: `要记住的内容，用自然语言简要描述，去除主体名（另一个userId传参已经足够指代是谁的记忆了），保留关键细节。如：将于2026.8.3去上海青浦区出差，暂定9.1坐飞机回成都`,
				required: !0,
			},
			userId: {
				type: `number`,
				description: "当前用户消息中`<user_id>`标签内的一串数字（QQ号）",
				required: !0,
			},
			memoryId: {
				type: `string`,
				description:
					"要更新的已有记忆ID。`<memory>`标签里包含部分已有记忆，若其中某条需要修改，取它的ID填入此处。不传则视为新增记忆",
				required: !1,
			},
		},
		async ({ text: t, memoryId: n, userId: r }) => {
			let [i] = await l(en(t, r, n));
			return i
				? i.message
				: n
					? `已更新记忆${n}`
					: `已记住“${e(t, { maxLength: 15, truncateMiddle: !0 })}”，之后会在需要时自动召回`;
		},
	),
	Kt = D(
		`skip_reply`,
		`不回复消息，调用后不会向用户输出任何内容。你应该在什么时候调用：
- 用户主动要求终止对话时`,
		{ reason: { type: `string`, description: `拒绝回复的理由。`, required: !0 } },
		({ reason: e }, t) => {
			if (t?.messages) {
				let e = t.messages.at(-1)?.tool_calls?.[0]?.id;
				t.messages.push({
					role: `tool`,
					tool_call_id: e,
					content: `已拒绝回复用户，下一条消息将会是用户发起的另一轮对话`,
				});
			}
			let n = /* @__PURE__ */ Error(`模型拒绝回复消息，理由：${e}`);
			throw ((n.name = `ignore`), n);
		},
	);
const qt = de.resolve(`src/openai/prompts`),
	q = (e) => {
		let t = le.readFileSync(de.join(qt, `${e}.md`), `utf-8`).replace(/\{[^}]+\}/g, (e) => {
			let t = e.slice(1, -1),
				n = Le(O, t);
			return String(n || e);
		});
		return (s(`载入提示词：${e}（~${Ee(t)}tokens）`), t);
	},
	Jt = q(`identity-anchor`),
	Yt = q(`summarize`),
	Xt = q(`base`),
	Zt = q(`collect-memories`),
	Qt = q(`vision-understanding`),
	$t = (e) => {
		let n =
			Object.entries(e).map(
				([e, t]) =>
					`# ${e}\n${Object.entries(t).map(([e, t]) => `- ${e}: ${t}`).join(`
`)}`,
			).join(`

`) || `（暂无相关记忆）`;
		return X(t(`memory`, n));
	},
	J = async (e) => (await Wt(`/data/user/${e}.json`)) ?? {},
	en = async (e, t, n) => {
		let r = await J(t);
		n ? (r[n] = e) : (r[ze()] = e);
		let i = Object.values(r).reduce((e, t) => e + t.length, 0);
		if (i > O.etc.budgetOfUserMemory)
			throw Error(
				`用户${t}的记忆容量超出上限（${i}/${O.etc.budgetOfUserMemory}字），请考虑：\n1. 精简历史记忆中的冗余信息\n2. 清理过时记忆\n提示：<memory>标签内的信息已按时间顺序排列`,
			);
		await K(`/data/user/${t}.json`, r);
	},
	tn = async (e, t) => {
		let n = await J(e);
		(delete n[t], await K(`/data/user/${e}.json`, n));
	},
	nn = async (t, n) => {
		let r = {},
			i = Array.isArray(n) ? n : [n];
		for (let e of i) {
			let t = await J(e);
			Object.keys(t).length > 0 && (r[e] = t);
		}
		let a = $t(r);
		(t.push(a), s(`注入记忆：${e(a.content, { maxLength: 100, truncateMiddle: !0 })}`));
	},
	rn = (e) => {
		let t = e.findLastIndex((e) => typeof e.content == `string` && o(e.content, `memory`));
		t !== -1 && e.splice(t, 1);
	},
	an = async (e) => {
		let n = e.filter(
			(e) =>
				typeof e.content == `string` &&
				(e.role === `user` || e.role === `assistant`) &&
				!e.tool_calls,
		);
		if (!n.length) return;
		let i = /* @__PURE__ */ new Set();
		for (let e of n) {
			let t = r(e.content, `user_id`);
			t &&
				i.add(
					Number(
						t.replaceAll(
							`
`,
							``,
						),
					),
				);
		}
		if (!i.size) return;
		let a = [{ role: `system`, content: Zt }, ...n],
			o = {};
		for (let e of i) {
			let t = await J(e);
			Object.keys(t).length > 0 && (o[e] = t);
		}
		a.push($t(o));
		let c = {
			role: `user`,
			content: t(`system-reminder`, `请根据系统提示词，开始记忆采集任务`),
		};
		a.push(c);
		let l;
		try {
			for await (let e of Oe(G.current, a, { stream: !1, tools: [Gt, on, Kt] }))
				switch (e.type) {
					case `tool_call`:
						s(`采集记忆-调用工具${e.name}`, e.args);
						break;
					case `tool_result`:
						s(`采集记忆-工具结果：${e.name}`, e.result);
						break;
					case `done`:
						l = e.usage;
						break;
					case `error`:
						s(`采集记忆失败：${e.message}`);
						return;
				}
			l &&
				s(
					`采集记忆消耗：`,
					l,
					`
`,
				);
		} catch {}
	};
var on = D(
	`delete_memory`,
	`删除一条用户的记忆。
何时调用：
- 用户明确删除/弃用/否认某条记忆
- 你在执行记忆采集/整理任务时
何时不能调用：
- \`memory\`标签里不存在相关记忆`,
	{
		userId: {
			type: `number`,
			description: "当前用户消息中`<user_id>`标签内的一串数字（QQ号）",
			required: !0,
		},
		memoryId: {
			type: `string`,
			description:
				"要删除的已有记忆ID。`<memory>`标签里包含部分已有记忆，若其中某条需要删除，取它的ID填入此处",
			required: !0,
		},
	},
	async ({ userId: e, memoryId: t }) => (await tn(e, t), `已删除记忆 ${t}`),
);
const sn = b({
	data: f(b({ url: T() })),
	created: x(y()),
	output_format: x(T()),
	size: x(T()),
	usage: x(
		b({
			input_tokens: y(),
			input_tokens_details: b({ image_tokens: y(), text_tokens: y() }),
			output_tokens: y(),
			total_tokens: y(),
			images_count: y(),
		}),
	),
});
var cn = D(
		`generate_image`,
		`生成一张图片。何时调用：用户主动要求你生成一张图片，且提供了生图提示词（prompt）`,
		{
			prompt: {
				type: `string`,
				description: `生图提示词，如：DeepSeek的Q版二次元形象图`,
				required: !0,
			},
		},
		async ({ groupId: e, prompt: t }) => {
			let n = i(`https://apihub.agnes-ai.com/v1`, {
					headers: { Authorization: `Bearer ${O.apiKeys.agnes}` },
				}),
				[r, a] = await l(
					n.post(`/images/generations`, {
						model: `agnes-image-2.5-flash`,
						prompt: t,
						size: `1024x1024`,
						extra_body: { response_format: `url` },
					}),
				);
			if (r) return `图片生成失败：${r.message}`;
			let o = C(sn, a);
			if (!o.success) return `图片生成失败：${o.issues[0].message}`;
			let { data: c, usage: u } = o.output,
				{ url: d } = c[0] ?? {};
			return d
				? (u && s(`生成了一张图片，消耗`, u),
					await V(e, [lt(d)]),
					`生成了一张图片：${d}\n已经发送给用户，你可以和TA继续对话，或者调用skip_reply就此打住`)
				: `图片生成失败：服务调用成功，但未返回任何图片地址`;
		},
	),
	ln = D(
		`load_memory`,
		"手动召回用户相关记忆。何时调用：自动注入的`memory`消息不含本轮对话所需的用户记忆（例如本轮是用户A问你关于用户B的事情，但`memory`只注入了A的记忆，此时你可以调用本工具召回用户B的记忆）",
		{
			userId: {
				type: `number`,
				description: "当前用户消息中`<user_id>`标签内的一串数字（QQ号）",
				required: !0,
			},
		},
		async ({ userId: e }) => {
			let t = await J(e);
			return t ? $t({ userId: t }) : `不存在用户${e}的记忆`;
		},
	);
const un = b({ title: T(), content: T() });
var dn = D(
	`web_fetch`,
	`抓取网页，返回页面标题与Markdown格式的内容`,
	{
		url: {
			type: `string`,
			description: `要抓取的网页地址，长度不超过8192；必须为含host的HTTP/HTTPS URL`,
			required: !0,
		},
	},
	async ({ url: e }) => {
		let { deepseek: t } = O.apiKeys;
		if (!t)
			return `抓取失败：请先配置config.apiKeys.deepseek，才能获得DeepSeek联网搜索工具的使用能力`;
		let n = i(`https://api.deepseek.com/v1`, { headers: { Authorization: `Bearer ${t}` } }),
			[r, a] = await l(n.post(`/tools/fetch`, { url: e }));
		if (r) return `抓取失败：${r.message}`;
		let o = C(un, a);
		return o.success ? o.output : `抓取成功，但数据结构校验失败：${o.issues[0].message}`;
	},
);
const fn = b({
		results: f(
			b({
				rerank_score: x(v(y())),
				authority: x(v(y())),
				title: T(),
				url: T(),
				summary: x(v(T())),
				site_name: x(v(T())),
				date: x(v(T())),
			}),
		),
	}),
	pn = (e, t) => {
		let n = [];
		if (
			(typeof e == `number` && e >= 0 && n.push({ score: Math.min(e / 3, 1), weight: 0.65 }),
			typeof t == `number` && t >= 0 && n.push({ score: Math.min(t / 4, 1), weight: 0.35 }),
			!n.length)
		)
			return `unknown`;
		let r = n.reduce((e, t) => e + t.weight, 0),
			i = n.reduce((e, t) => e + t.score * t.weight, 0) / r;
		return i >= 0.7 ? `high` : i >= 0.4 ? `medium` : `low`;
	};
var mn = D(
	`web_search`,
	`按query搜索网页，返回结构化的结果列表`,
	{
		query: {
			type: `string`,
			description: `搜索词。支持site:、-site:、引号等搜索语法。必须为1-128个Unicode字符，且不能全为空白`,
			required: !0,
		},
	},
	async ({ query: e }) => {
		let { deepseek: t } = O.apiKeys;
		if (!t)
			return `搜索失败：请先配置config.apiKeys.deepseek，才能获得DeepSeek联网搜索工具的使用能力`;
		let n = i(`https://api.deepseek.com/v1`, { headers: { Authorization: `Bearer ${t}` } }),
			[r, a] = await l(n.post(`/tools/search`, { query: e }));
		if (r) return `搜索失败：${r.message}`;
		let o = C(fn, a);
		if (!o.success) return `搜索成功，但数据结构校验失败：${o.issues[0].message}`;
		let { results: s } = o.output;
		return s.length
			? s.map(({ rerank_score: e, authority: t, ...n }) => ({ ...n, quality: pn(e, t) }))
			: `搜索成功，但结果是空的`;
	},
);
const Y = [Vt, De, Ut, Kt, ln, Gt, on];
(O.apiKeys.deepseek && Y.push(mn, dn),
	O.apiKeys.agnes && Y.push(cn),
	Object.keys(O.mcpServers).length > 0 && Y.push(...(await ke(O.mcpServers))),
	Y.forEach((e) => {
		s(`启用工具：${e.function.name}（~${Ee(JSON.stringify(e.function))}tokens）`);
	}));
const hn = async (n, r) => {
		let {
			model: i = G.current,
			beforeToolCall: a,
			afterToolResult: o,
			lineCountLimit: c = 4,
		} = r ?? {};
		if (!i) throw Error(`当前没有可用的模型，请完善配置文件`);
		let l = n.findLastIndex((e) => e.role === `user`),
			u = n[l];
		typeof u?.content == `string` &&
			u.content.includes(O.etc.safeWord) &&
			n.splice(l, 0, { role: `system`, content: t(`system-reminder`, Jt) });
		let d = ``,
			f = ``,
			p,
			m = 1,
			h = !1;
		e: for (; !h;) {
			for await (let t of Oe(i, n, { stream: !1, tools: Y }))
				switch (t.type) {
					case `tool_call`:
						(await a?.(t), s(`调用工具：${t.name}`, t.args));
						break;
					case `tool_result`:
						(await o?.(t, { turn: m }),
							s(
								`工具结果：${t.name}`,
								e(t.result, { maxLength: 300, truncateMiddle: !0 }),
							));
						break;
					case `done`:
						((d = t.reasoning ?? ``), (f = t.content), (p = t.usage), m++);
						break;
					case `error`: {
						let e = Bt(i);
						if (e) {
							(s(`${i.model}不可用，已轮换为${e.model}`), (i = e), (G.current = e));
							continue e;
						}
						throw Error(t.message);
					}
				}
			let r = f.split(/\n+/).filter(Boolean).length;
			r > c
				? (n.push(
						X(
							t(
								`system-reminder`,
								`说话风格与系统提示词里的不一致，请删减回复行数（${r}行，最多4行）`,
							),
						),
					),
					s(`回复行数超过限制，准备全修（${r}行，最多4行）`))
				: (h = !0);
		}
		return (
			d && s(`思考内容：`, e(d)),
			s(`回复内容：`, e(f)),
			s(
				`本轮消耗：`,
				p,
				`
`,
			),
			{ reasoning: d, content: j(f), usage: p }
		);
	},
	gn = async (e, t = `image`) => {
		let n = A(e);
		if (n !== `base64` && n !== `remote`) throw Error(`不支持的URL：${e}`);
		let r = zt(t);
		if (!r) throw Error(`未配置支持${t}的多模态模型，请完善config.json`);
		let { content: i } = await hn([X([Z(e, { type: t }), { type: `text`, text: Qt }])], {
			model: r,
			lineCountLimit: 1 / 0,
		});
		return i;
	},
	X = (e, t) => {
		let { role: n = `user`, ...r } = t ?? {};
		return { role: n, content: e, ...r };
	},
	Z = (e, t) => {
		let { type: n = `image`, format: r = `wav` } = t ?? {},
			i = n === `image` ? `image_url` : n === `video` ? `video_url` : `input_audio`,
			a = { type: i, [i]: { url: e } };
		return (
			i === `input_audio` &&
				((a[i].format = r), delete a[i].url, (a[i].data = e.split(`base64,`).at(-1))),
			a
		);
	},
	_n = (e) =>
		t(
			`message`,
			`
					${e.isQuoted ? t(`is_quoted`, e.isQuoted) : ``}
					${t(`user_id`, e.userId)}
					${t(`user_name`, e.nickname)}
					${t(`body`, e.body)}
					${e.mentionedUserIds?.length ? t(`mentioned_user_ids`, e.mentionedUserIds.join(`,`)) : ``}
					${t(`time`, /* @__PURE__ */ new Date().toLocaleString())}`,
		).replace(/[\t\n]+/g, (e) => [...new Set(e)].join(``)),
	Q = async (e, n) => {
		let {
				sender: { nickname: r, user_id: i },
			} = e,
			{ isQuoted: a = !1 } = n ?? {},
			{ modalities: o } = G.current,
			c = [],
			u = [],
			d = [],
			f = [],
			p = [],
			m = [];
		for (let t of e.message)
			if (M(t)) c.push(t.data.text);
			else if (Ue(t)) {
				let { url: e } = t.data,
					n = `（无法识别图片）`,
					[r, i] = await l(Re(e));
				if (r) {
					(s(`图片压缩失败：${r.message}`), u.push(n));
					continue;
				}
				if (o?.includes(`image`)) u.push(i);
				else {
					let [e, t] = await l(gn(i));
					if (e) {
						(s(`图片翻译失败：${e.message}`), u.push(n));
						continue;
					}
					u.push(t);
				}
			} else if (N(t)) {
				let { file: e, url: n } = t.data,
					r = `（无法识别视频）`,
					i = e ? await It(e) : ``;
				if (!i) {
					let [t, a] = await l(Lt(n, { filename: e }));
					if (t) {
						(s(`上传视频失败：${t.message}`), d.push(r));
						continue;
					}
					i = a;
				}
				let [a, o] = await l(gn(i, `video`));
				if (a) {
					(s(`视频翻译失败：${a.message}`), d.push(r));
					continue;
				}
				d.push(o);
			} else if (P(t)) {
				let { file: e } = t.data,
					n = `[无法识别音频]`,
					[r, i] = await l(st(e, `wav`));
				if (r) {
					(s(`读取音频失败：${r.message}`), f.push(n));
					continue;
				}
				let [a] = await l(jt(i, `wav`));
				if (a) {
					(s(`转换音频格式失败：${a.message}`), f.push(n));
					continue;
				}
				e = i.file_name;
				let o = e ? await It(e) : ``;
				if (!o) {
					let [t, r] = await l(Lt(i.file, { filename: e }));
					if (t) {
						(s(`上传音频失败：${t.message}`), d.push(n));
						continue;
					}
					o = r;
				}
				let [c, u] = await l(gn(o, `audio`));
				if (c) {
					(s(`音频翻译失败：${c.message}`), f.push(n));
					continue;
				}
				f.push(u);
			} else if (F(t)) p.push(t.data.qq);
			else if (I(t)) {
				let n = await ot(t.data.id),
					r = async (t) => {
						let n = { ...e, ...t, message: t.content },
							[i] = n.message;
						if (I(i)) {
							let e = await ot(i.data.id);
							for (let t of e) await r(t);
						} else {
							let e = await Q(n);
							m.push(...e);
						}
					};
				for (let e of n) await r(e);
			} else if (L(t)) {
				let e = await at(t.data.id);
				if (e) {
					let t = await Q(e, { ...n, isQuoted: !0 });
					m.push(...t);
				}
			}
		return [
			...m,
			...u.map((e) => {
				let n = A(e),
					a =
						n === `base64` || n === `remote`
							? [Z(e)]
							: t(`image`, e, { sender_id: i, sender_name: r });
				return X(a);
			}),
			...d.map((e) => {
				let n = A(e),
					a =
						n === `base64` || n === `remote`
							? [Z(e, { type: `video` })]
							: t(`video`, e, { sender_id: i, sender_name: r });
				return X(a);
			}),
			...f.map((e) => {
				let n = A(e),
					a =
						n === `base64` || n === `remote`
							? [Z(e, { type: `audio`, format: `wav` })]
							: t(`audio`, e, { sender_id: i, sender_name: r });
				return X(a);
			}),
			c.length > 0 &&
				X(
					_n({
						userId: i,
						nickname: r,
						body: c
							.join(
								`
`,
							)
							.trim(),
						isQuoted: a,
						mentionedUserIds: p,
					}),
				),
		].filter(Boolean);
	},
	vn = i(`https://api.bilibili.com/x/web-interface`),
	yn = /http[s]?:\/\/\w+\.bilibili\.com\/[A-Za-z0-9?_=&/.]+|https:\/\/b23\.tv\/[A-Za-z0-9]+/;
let bn = new URL(`https://example.com`);
const xn = async (e) => {
		let t = e.match(yn)?.[0];
		if (!t) return {};
		let n = new URL(t.includes(`b23.tv`) ? await a(t) : t);
		if (bn === n) return (s(`跳过了对链接“${n}”的解析`), {});
		bn = n;
		let r = n.pathname.includes(`/video/BV`)
			? `video`
			: n.hostname === `live.bilibili.com`
				? `live`
				: ``;
		if (r === ``) return {};
		if (r === `video`) {
			let e = n.pathname.match(/BV[a-zA-Z0-9]+/)?.[0],
				t = await vn.get(`/view?bvid=${e}`),
				{ data: r } = re(ht, t),
				i = [];
			(n.searchParams.has(`p`) && i.push(`p=${n.searchParams.get(`p`)}`),
				n.searchParams.has(`t`) && i.push(`t=${n.searchParams.get(`t`)}`));
			let a = `${n.origin}${n.pathname}${i.length > 0 ? `?${i.join(`&`)}` : ``}`;
			return (s(`解析到B站视频：${a}`), { url: a, videoDetail: r });
		}
		let i = n.pathname.replace(`/`, ``),
			o = await xt(i),
			c = `${n.origin}${n.pathname}`;
		return (s(`解析到B站直播：${c}`), { url: c, roomInfo: o });
	},
	Sn = (e) => {
		let { pic: t, title: n, owner: r, duration: i, stat: a, pubdate: o, bvid: s } = e;
		return [
			lt(t),
			H(
				[
					n,
					`@${r.name}\n`,
					`视频时长：${Math.floor(i / 60)}分${i % 60}秒`,
					`发布时间：${/* @__PURE__ */ new Date(o * 1e3).toLocaleString()}`,
					`${k(a.view)}播放 ${k(a.like)}点赞 ${k(a.coin)}硬币 ${k(a.favorite)}收藏`,
					`https://www.bilibili.com/video/${s}`,
				].join(`
`),
			),
		];
	},
	Cn = (e) => {
		let {
			keyframe: t,
			title: n,
			live_status: r,
			area_name: i,
			live_time: a,
			short_id: o,
			room_id: s,
		} = e;
		return [
			t && lt(t),
			H(
				[
					n,
					`\n状态：${r === 1 ? `直播中` : `未开播`}`,
					`分区：${i}`,
					`开播时间：${a}`,
					`https://live.bilibili.com/${o || s}`,
				].join(`
`),
			),
		].filter(Boolean);
	},
	wn = async (e, n) => {
		let r = JSON.stringify(e.message.map((e) => e.data));
		try {
			let { videoDetail: i, roomInfo: a } = await xn(r);
			if (i || a) {
				let r = i ? Sn(i) : Cn(a),
					o = t(`video`, ut(r), {
						sender_id: e.sender.user_id,
						sender_name: e.sender.nickname,
					});
				return (n.push(X(o)), r);
			}
		} catch {}
		return [];
	},
	Tn = async (e, t) => {
		try {
			if (t.name === `generate_image`) {
				let n = JSON.parse(t.args);
				((n.groupId = e.group_id), (t.args = JSON.stringify(n)));
			}
		} catch {}
	},
	En = async (e, n, r) => {
		r.turn > O.etc.maxTurnsToReply &&
			(n.result = t(
				`system-reminder`,
				`本次对话已达轮次上限，请立即停止并回复用户，可以询问用户是否继续调查`,
			));
	},
	Dn = (...e) => ({
		reply: e.map((e) =>
			typeof e == `string` ? H(j(e)) : (M(e) && (e.data.text = j(e.data.text)), e),
		),
		at_sender: !0,
	}),
	On = async (e, t, n) => {
		let r = e
			.split(
				`
`,
			)
			.filter(Boolean);
		for (let e = 0; e < r.length; e++) {
			let i = r[e],
				a = [H(i)];
			(e === 0 &&
				n?.at &&
				(a.unshift(ct(n.at)), M(a[1]) && (a[1].data.text = ` ${a[1].data.text}`)),
				e !== 0 && (await c(i.length * 300)),
				await V(t, a));
		}
	},
	kn = async (e, t) => {
		let n = /* @__PURE__ */ new Date();
		(n.setDate(n.getDate() - O.etc.NDayToSummarize),
			n.setHours(23),
			n.setMinutes(59),
			n.setSeconds(59));
		let i = (e) => {
				if (typeof e.content != `string`) return !1;
				let t = new Date(r(e.content, `time`) || ``);
				return !Number.isNaN(t.getTime()) && t <= n;
			},
			a = e.find((e) => typeof e.content == `string` && r(e.content, `time`));
		if (!a || !i(a)) return;
		let o = e.findLastIndex(i);
		if (o === -1) return;
		let c = e.slice(0, o + 1),
			l = e.slice(o + 1);
		(await Te.summarizeMessages(c, {
			model: G.current,
			systemPrompt: Yt,
			beforeSummarize: t?.beforeSummarize,
		}),
			e.splice(0, e.length, ...c, ...l),
			s(`自动压缩了${n.toLocaleString()}及之前的消息`));
	},
	An = async (e, t, n) => {
		let { shouldRemoveInjectedMemory: r, usage: i } = n ?? {};
		(r && rn(t),
			await l(kn(t, { beforeSummarize: an })),
			await l(
				Te(t, G.current, {
					usage: i,
					...O.etc,
					summarizeOptions: { systemPrompt: Yt, beforeSummarize: an },
				}),
			));
	},
	$ = /* @__PURE__ */ new Map(),
	jn = async (e, n) => {
		let {
				whenEmpty: r = () => [{ role: `system`, content: Xt }],
				whenLoadFromLocal: i = (e) => {
					((e[0].content = Xt),
						e.push({
							role: `user`,
							content: t(
								`system-reminder`,
								`当前使用的模型：${G.current.model ?? O.models[0]?.model ?? `未知`}`,
							),
						}));
				},
			} = n ?? {},
			a = $.get(e);
		if (a) return a;
		let o = await Wt(`/data/group/${e}.json`);
		if (((o ||= r()), i(o), $.set(e, o), (a = o), $.size > O.etc.maxActiveGroupCount))
			for (let [t, n] of $)
				t !== e &&
					(await navigator.locks.request(
						`group-${t}`,
						{ ifAvailable: !0 },
						(e) => e !== null,
					)) &&
					K(`/data/group/${t}.json`, n)
						.then(() => {
							($.delete(t), s(`已释放不活跃的群消息：${t}`));
						})
						.catch((e) => {
							s(`未能释放群消息：${e.message}`);
						});
		return a;
	},
	Mn = async (e, t) => {
		if (e) await K(`/data/group/${e}.json`, t ?? $.get(e));
		else for (let [e, t] of $) await Mn(e, t);
	};
(Fe(), u());
const Nn = Dt();
Nn.post(`/`, async (e) => {
	let t = await e.req.json(),
		r = C(R, t);
	if (!r.success) return e.body(null, 204);
	let i = r.output;
	if (!i.message.length || i.self_id !== Number(O.bot.selfId)) return e.body(null, 204);
	let { group_id: a, user_id: o } = i,
		c = await jn(a),
		u = i.message.some(Je);
	if (c[0]?.role !== `system`)
		return (s(`${a}的系统提示词被吞了，最近写了什么操作上下文的代码？`), e.body(null, 204));
	let d = await wn(i, c);
	if (d.length > 0) return u ? e.json(Dn(...d)) : (await V(a, d), e.body(null, 204));
	let f = await navigator.locks.request(`group-${a}`, async () => {
		let e = !1,
			t;
		try {
			let n = await Q(i);
			c.push(...n);
			let r = Math.random() <= O.etc.replyProbabilityNotAt;
			if (!u && !r) throw Error();
			(await nn(c, o), (e = !0));
			let { content: s, ...l } = await hn(c, {
				beforeToolCall: (e) => Tn(i, e),
				afterToolResult: (e, t) => En(i, e, t),
			});
			if (!s.trim()) throw Error(`模型生成了空消息，可能是故障或无语了`);
			((t = l.usage), await On(s, a, { at: u ? o : void 0 }));
		} catch (e) {
			return e;
		} finally {
			await An(i, c, { shouldRemoveInjectedMemory: e, usage: t });
		}
		await l(Mn(a, c));
	});
	if (!Error.isError(f) || f.message === `` || f.name === `ignore`) return e.body(null, 204);
	let p = n(f);
	return u ? e.json(Dn(p)) : (s(`抛出了一个异常：${p}`), e.body(null, 204));
});
const Pn = Ct(),
	Fn = kt(Nn, O.bot.onebotHttpPostPort);
Fn.on(`listening`, () => {
	s(`服务器已启动`, Fn.address());
});
const In = async (e) => {
	(s(`收到${e}信号，正在关闭服务器...`),
		await Mn(),
		Pn(),
		Fn.close(() => {
			process.exit(0);
		}));
};
(process.on(`SIGINT`, In), process.on(`SIGTERM`, In));
export {};
