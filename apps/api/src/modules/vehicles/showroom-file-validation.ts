import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import { mediaUploadPolicy } from '../catalogue/product-media-policy';

export async function checkFile(bytes:Buffer,mime:string) {
  if (mime==='application/pdf') {
    if (bytes.subarray(0,5).toString()!=='%PDF-'||!bytes.subarray(-1024).includes(Buffer.from('%%EOF')))
      throw new BadRequestException('Invalid PDF');
    return;
  }
  try {
    const image=sharp(bytes,{limitInputPixels:mediaUploadPolicy.maxPixels,failOn:'warning'});
    const info=await image.metadata();
    if ('image/'+info.format!==mime||!info.width||!info.height||(info.pages??1)>1) throw new Error();
    await image.stats();
  } catch { throw new BadRequestException('Invalid image'); }
}
