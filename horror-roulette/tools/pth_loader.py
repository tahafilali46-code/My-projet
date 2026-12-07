"""Load a PyTorch .pth state_dict into numpy arrays WITHOUT torch installed."""
import pickle, zipfile, numpy as np

_DT = {"FloatStorage": np.float32, "HalfStorage": np.float16, "DoubleStorage": np.float64,
       "LongStorage": np.int64, "IntStorage": np.int32}

def load_pth(path):
    zf = zipfile.ZipFile(path)
    names = zf.namelist()
    prefix = names[0].split("/")[0]
    class _Storage:
        def __init__(self, dtype, key): self.dtype, self.key = dtype, key
    def _rebuild(storage, offset, size, stride, *a):
        buf = np.frombuffer(zf.read(f"{prefix}/data/{storage.key}"), dtype=storage.dtype)
        n = int(np.prod(size)) if len(size) else 1
        if len(size) == 0:
            return buf[offset:offset+1].reshape(())
        arr = np.lib.stride_tricks.as_strided(buf[offset:], shape=size,
              strides=[s * buf.itemsize for s in stride])
        return np.array(arr)
    class U(pickle.Unpickler):
        def find_class(self, mod, name):
            if name == "_rebuild_tensor_v2": return _rebuild
            if name in _DT: return name
            if mod == "collections" and name == "OrderedDict":
                import collections; return collections.OrderedDict
            if name == "_rebuild_parameter": return lambda t, *a: t
            return super().find_class(mod, name)
        def persistent_load(self, pid):
            _, stype, key, loc, numel = pid
            return _Storage(_DT[stype], key)
    return U(zf.open(f"{prefix}/data.pkl")).load()
