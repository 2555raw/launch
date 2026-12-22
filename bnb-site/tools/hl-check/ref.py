import json, msgpack
from eth_account import Account
from hyperliquid.utils.signing import action_hash, sign_l1_action, order_request_to_order_wire, order_wires_to_order_action, sign_user_signed_action, float_to_wire
KEY = '0x' + '11' * 32
w = Account.from_key(KEY)
cases = []
o1 = order_request_to_order_wire({'coin':'BTC','is_buy':True,'sz':0.00123,'limit_px':98765.0,'reduce_only':False,'order_type':{'limit':{'tif':'Ioc'}}}, 0)
o2 = order_request_to_order_wire({'coin':'HYPE','is_buy':False,'sz':12.5,'limit_px':41.234,'reduce_only':True,'order_type':{'limit':{'tif':'Ioc'}}}, 159)
for act in [order_wires_to_order_action([o1]), order_wires_to_order_action([o2]), {'type':'updateLeverage','asset':159,'isCross':True,'leverage':7}]:
    nonce = 1733000000123
    cases.append({'action': act, 'nonce': nonce, 'packed': msgpack.packb(act).hex(), 'hash': '0x' + action_hash(act, None, nonce, None).hex(), 'sig': sign_l1_action(w, act, None, nonce, None, True)})
# approveAgent with a chosen signatureChainId (the SDK fixes 0x66eee; we pass the wallet's chain)
import hyperliquid.utils.signing as S
act = {'type':'approveAgent','agentAddress':'0x1234567890abcdef1234567890ABCDEF12345678'.lower(),'agentName':'Ysley','nonce':1733000000999}
data = S.user_signed_payload('HyperliquidTransaction:ApproveAgent', [{"name":"hyperliquidChain","type":"string"},{"name":"agentAddress","type":"address"},{"name":"agentName","type":"string"},{"name":"nonce","type":"uint64"}], {**act, 'signatureChainId':'0x1863d', 'hyperliquidChain':'Mainnet'})
approve = S.sign_inner(w, data)
print(json.dumps({'cases': cases, 'wire': [float_to_wire(x) for x in [0.00123, 98765.0, 41.234, 12.5, 1e-8, 100]], 'approve': approve}))
# grouped entry + take profit + stop loss, and a cancel
from hyperliquid.utils.signing import order_request_to_order_wire as W, order_wires_to_order_action as A
e = W({'coin':'ETH','is_buy':True,'sz':0.05,'limit_px':3100.5,'reduce_only':False,'order_type':{'limit':{'tif':'Gtc'}}}, 1)
tp = W({'coin':'ETH','is_buy':False,'sz':0.05,'limit_px':3060.0,'reduce_only':True,'order_type':{'trigger':{'isMarket':True,'triggerPx':3400.0,'tpsl':'tp'}}}, 1)
sl = W({'coin':'ETH','is_buy':False,'sz':0.05,'limit_px':2700.0,'reduce_only':True,'order_type':{'trigger':{'isMarket':True,'triggerPx':2900.0,'tpsl':'sl'}}}, 1)
extra = []
for act in [A([e, tp, sl], None, 'normalTpsl'), {'type':'cancel','cancels':[{'a':1,'o':123456789}]}]:
    nonce = 1733000000555
    extra.append({'action': act, 'nonce': nonce, 'packed': msgpack.packb(act).hex(), 'sig': sign_l1_action(w, act, None, nonce, None, True)})
print(json.dumps({'extra': extra}))
