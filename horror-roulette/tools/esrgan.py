"""Real-ESRGAN x4 upscaler (BSD-3 weights from xinntao/Real-ESRGAN) run through
onnxruntime. The RRDBNet graph is assembled directly in ONNX, so no torch is needed.
usage: python3 tools/esrgan.py <model.pth> <in.png> <out.png>"""
import sys, os, numpy as np, onnx, onnxruntime as ort
from onnx import helper, TensorProto, numpy_helper
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from pth_loader import load_pth

def build(params):
    nodes, inits, c = [], [], [0]
    def nm(p): c[0] += 1; return f"{p}_{c[0]}"
    def conv(x, key):
        w, b = key + ".weight", key + ".bias"
        if w not in [i.name for i in inits]:
            inits.append(numpy_helper.from_array(params[w].astype(np.float32), w))
            inits.append(numpy_helper.from_array(params[b].astype(np.float32), b))
        o = nm("conv"); nodes.append(helper.make_node("Conv", [x, w, b], [o], pads=[1,1,1,1], kernel_shape=[3,3])); return o
    def lrelu(x): o = nm("lr"); nodes.append(helper.make_node("LeakyRelu", [x], [o], alpha=0.2)); return o
    def cat(xs): o = nm("cat"); nodes.append(helper.make_node("Concat", xs, [o], axis=1)); return o
    def const(v):
        n = nm("k"); inits.append(numpy_helper.from_array(np.array(v, np.float32), n)); return n
    k02 = const(0.2)
    def mul(x, k): o = nm("mul"); nodes.append(helper.make_node("Mul", [x, k], [o])); return o
    def add(a, b): o = nm("add"); nodes.append(helper.make_node("Add", [a, b], [o])); return o
    scales = const([1, 1, 2, 2]); roi = const([])
    def up(x): o = nm("up"); nodes.append(helper.make_node("Resize", [x, roi, scales], [o], mode="nearest")); return o
    def rdb(x, p):
        x1 = lrelu(conv(x, p+".conv1")); x2 = lrelu(conv(cat([x,x1]), p+".conv2"))
        x3 = lrelu(conv(cat([x,x1,x2]), p+".conv3")); x4 = lrelu(conv(cat([x,x1,x2,x3]), p+".conv4"))
        x5 = conv(cat([x,x1,x2,x3,x4]), p+".conv5"); return add(mul(x5, k02), x)
    nblocks = len({k.split(".")[1] for k in params if k.startswith("body.")})
    feat = conv("input", "conv_first"); h = feat
    for i in range(nblocks):
        o = rdb(rdb(rdb(h, f"body.{i}.rdb1"), f"body.{i}.rdb2"), f"body.{i}.rdb3"); h = add(mul(o, k02), h)
    feat = add(feat, conv(h, "conv_body"))
    feat = lrelu(conv(up(feat), "conv_up1")); feat = lrelu(conv(up(feat), "conv_up2"))
    out = conv(lrelu(conv(feat, "conv_hr")), "conv_last")
    nodes.append(helper.make_node("Identity", [out], ["output"]))
    g = helper.make_graph(nodes, "rrdb", [helper.make_tensor_value_info("input", TensorProto.FLOAT, [1,3,None,None])],
                          [helper.make_tensor_value_info("output", TensorProto.FLOAT, [1,3,None,None])], inits)
    return helper.make_model(g, opset_imports=[helper.make_opsetid("", 13)], ir_version=8)

def upscale(model_path, img: Image.Image) -> Image.Image:
    p = load_pth(model_path); p = p.get("params_ema", p)
    sess = ort.InferenceSession(build(p).SerializeToString(), providers=["CPUExecutionProvider"])
    x = np.asarray(img.convert("RGB"), np.float32).transpose(2, 0, 1)[None] / 255.0
    y = sess.run(None, {"input": x})[0][0].transpose(1, 2, 0)
    return Image.fromarray((np.clip(y, 0, 1) * 255 + 0.5).astype(np.uint8))

if __name__ == "__main__":
    upscale(sys.argv[1], Image.open(sys.argv[2])).save(sys.argv[3])
