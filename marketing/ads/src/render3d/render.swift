// render <env.png> <labels.png> <out.png> <w> <h> <horizon> <ppu> <variant> <frames> <spp>
import Metal; import MetalKit; import Foundation; import CoreGraphics; import ImageIO; import UniformTypeIdentifiers
let a = CommandLine.arguments; let dev = MTLCreateSystemDefaultDevice()!, q = dev.makeCommandQueue()!
let src = try String(contentsOf: URL(fileURLWithPath: a[0]).deletingLastPathComponent().appendingPathComponent("scene.metal"), encoding: .utf8)
let lib = try dev.makeLibrary(source: src, options: nil); let pso = try dev.makeComputePipelineState(function: lib.makeFunction(name: "trace")!)
let tl = MTKTextureLoader(device: dev)
func tex(_ p: String) throws -> MTLTexture { try tl.newTexture(URL: URL(fileURLWithPath: p), options: [.SRGB: false, .generateMipmaps: true, .allocateMipmaps: true]) }
let env = try tex(a[1]), lab = try tex(a[2]); let w = Int(a[4])!, h = Int(a[5])!
let td = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba32Float, width: w, height: h, mipmapped: false); td.usage = [.shaderRead, .shaderWrite]; td.storageMode = .shared
let out = dev.makeTexture(descriptor: td)!
struct U { var w: UInt32, h: UInt32, frame: UInt32, spp: UInt32; var hor: Float, ppu: Float; var v: Int32; var pad: Float }
for f in 0..<Int(a[9])! { let cb = q.makeCommandBuffer()!, e = cb.makeComputeCommandEncoder()!; e.setComputePipelineState(pso)
  var u = U(w: UInt32(w), h: UInt32(h), frame: UInt32(f), spp: UInt32(a[10])!, hor: Float(a[6])!, ppu: Float(a[7])!, v: Int32(a[8])!, pad: 0)
  e.setTexture(out, index: 0); e.setTexture(env, index: 1); e.setTexture(lab, index: 2); e.setBytes(&u, length: MemoryLayout<U>.stride, index: 0)
  e.dispatchThreads(MTLSize(width: w, height: h, depth: 1), threadsPerThreadgroup: MTLSize(width: 8, height: 8, depth: 1)); e.endEncoding(); cb.commit(); cb.waitUntilCompleted(); if let er = cb.error { print(er); exit(1) } }
var buf = [Float](repeating: 0, count: w*h*4); out.getBytes(&buf, bytesPerRow: w*16, from: MTLRegionMake2D(0,0,w,h), mipmapLevel: 0)
var px = [UInt8](repeating: 255, count: w*h*4)
for i in 0..<w*h { let n = max(buf[i*4+3], 1); for c in 0..<3 { var x = buf[i*4+c]/n*0.70; x = x < 0.72 ? x : 0.72 + 0.28*(1-exp(-(x-0.72)/0.28)); let s = x <= 0.0031308 ? 12.92*x : 1.055*pow(x,1/2.4)-0.055; px[i*4+c] = UInt8(max(0,min(255, s*255+0.5))) } }
let ctx = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w*4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: a[3]) as CFURL, UTType.png.identifier as CFString, 1, nil)!; CGImageDestinationAddImage(d, ctx.makeImage()!, nil); CGImageDestinationFinalize(d)
