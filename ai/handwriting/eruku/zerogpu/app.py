"""Experimental ZeroGPU Space: actual deployment and inference are unverified."""
import spaces  # Must be imported before torch so ZeroGPU can set up CUDA emulation.
import gradio as gr
import torch
from PIL import Image, UnidentifiedImageError
from transformers import AutoConfig, AutoModel
from validation import reference, text, output

MODEL_ID = 'HERIUN/eruku_korean'
VAE_ID = 'HERIUN/emuru_vae_korean'

# ZeroGPU requires the model to be placed on CUDA at module scope. Actual GPU
# allocation happens only inside the decorated callback, not during startup.
config = AutoConfig.from_pretrained(MODEL_ID, trust_remote_code=True)
if config.vae_name_or_path != VAE_ID:
    raise RuntimeError('Unexpected upstream VAE configuration')
model = AutoModel.from_pretrained(MODEL_ID, trust_remote_code=True).eval().cuda()

@spaces.GPU(duration=120)
def generate(style_image, style_text, gen_text):
    try:
        if not style_image:
            raise ValueError('PNG 또는 JPEG 손글씨 이미지를 선택해 주세요.')
        with Image.open(style_image) as source:
            if source.format not in ('PNG', 'JPEG'):
                raise ValueError('PNG 또는 JPEG 이미지만 지원합니다.')
            image = reference(source)
        style = text(style_text, 100, '참조 문장')
        target = text(gen_text, 30, '생성 문장')
    except (ValueError, OSError, Image.DecompressionBombError, UnidentifiedImageError):
        raise gr.Error('이미지 또는 문장을 확인해 주세요. PNG/JPEG 한 장과 한 줄 문장이 필요합니다.') from None
    try:
        with torch.inference_mode():
            result = model.generate_handwriting(style_image=image, style_text=style, gen_text=target, cfg_scale=1.5)
        return output(result)
    except Exception:
        # Do not log personal text or image data.
        raise gr.Error('모델 추론 또는 출력 이미지 검증에 실패했습니다. Space 상태와 사용량을 확인해 주세요.') from None

with gr.Blocks(delete_cache=(60, 600), analytics_enabled=False, title='RE Eruku 실험') as demo:
    gr.Markdown('## RE Eruku 실험\n한 줄 손글씨 이미지와 실제 적힌 문장을 입력하세요. 생성 결과는 AI 이미지입니다.')
    style_image = gr.File(label='참조 이미지 (PNG/JPEG)', file_types=['.png', '.jpg', '.jpeg'], type='filepath')
    style_text = gr.Textbox(label='참조 이미지에 적힌 문장', max_lines=1)
    gen_text = gr.Textbox(label='새 문장', max_lines=1)
    button = gr.Button('생성')
    result = gr.Image(label='생성 결과', type='pil', format='png')
    button.click(generate, [style_image, style_text, gen_text], result, api_name='generate', concurrency_limit=1)

demo.queue(default_concurrency_limit=1, max_size=10)
if __name__ == '__main__':
    demo.launch(max_file_size='10mb', show_error=False)
