import sharp from 'sharp';
import * as cvm from '@cvmts/cvm-rs';
// A good balance. TODO: Configurable?
let gJpegQuality = 35;
const kThumbnailSize = {
    width: 400,
    height: 300
};
// this returns appropiate Sharp options to deal with CVMTS raw framebuffers
// (which are RGBA bitmaps, essentially. We probably should abstract that out but
// that'd mean having to introduce that to rfb and oihwekjtgferklds;./tghnredsltg;erhds)
function GetRawSharpOptions(size) {
    return {
        width: size.width,
        height: size.height,
        channels: 4
    };
}
export class JPEGEncoder {
    static SetQuality(quality) {
        gJpegQuality = quality;
    }
    static async Encode(canvas, displaySize, rect) {
        let offset = (rect.y * displaySize.width + rect.x) * 4;
        return cvm.jpegEncode({
            width: rect.width,
            height: rect.height,
            stride: displaySize.width,
            buffer: canvas.subarray(offset)
        });
    }
    static async EncodeThumbnail(buffer, size) {
        let { data, info } = await sharp(buffer, { raw: GetRawSharpOptions(size) })
            .resize(kThumbnailSize.width, kThumbnailSize.height, { fit: 'fill' })
            .raw()
            .toBuffer({ resolveWithObject: true });
        return cvm.jpegEncode({
            width: kThumbnailSize.width,
            height: kThumbnailSize.height,
            stride: kThumbnailSize.width,
            buffer: data
        });
    }
}
