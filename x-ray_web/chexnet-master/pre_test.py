import torch
import torch.nn as nn
from DensenetModels import DenseNet121
import torch.backends.cudnn as cudnn
from torchvision import transforms
from PIL import Image


def predict_single_image(image_path, pathModel, nnArchitecture='DENSE-NET-121', transResize=256, transCrop=224):
    """
    基于原始测试逻辑的单张图像预测
    返回: {类别名称: 概率值}
    """
    CLASS_NAMES = ['Atelectasis', 'Cardiomegaly', 'Effusion', 'Infiltration', 'Mass',
                   'Nodule', 'Pneumonia', 'Pneumothorax', 'Consolidation', 'Edema',
                   'Emphysema', 'Fibrosis', 'Pleural_Thickening', 'Hernia']

    # 保持原始设备设置
    cudnn.benchmark = True
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    # -------------------- 1. 模型加载（完全保持原逻辑） --------------------
    if nnArchitecture == 'DENSE-NET-121':
        local_weights_path = '/ai/cunchu/jingsai_data/densenet_model_weight/densenet121-a639ec97.pth'
        model = DenseNet121(classCount=14, local_weight_path=local_weights_path).to(device)

        # 原始权重处理逻辑
        modelCheckpoint = torch.load(pathModel)['state_dict']
        for k in list(modelCheckpoint.keys()):
            index = k.rindex('.')
            if (k[index - 1] == '1' or k[index - 1] == '2'):
                modelCheckpoint[k[:index - 2] + k[index - 1:]] = modelCheckpoint[k]
                del modelCheckpoint[k]
        modelCheckpoint = {k.replace('module.', ''): v for k, v in modelCheckpoint.items()}
        model.load_state_dict(modelCheckpoint)

    # -------------------- 2. 数据预处理（保持TenCrop） --------------------
    normalize = transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    transform = transforms.Compose([
        transforms.Resize(transResize),
        transforms.TenCrop(transCrop),
        transforms.Lambda(lambda crops: torch.stack([transforms.ToTensor()(crop) for crop in crops])),
        transforms.Lambda(lambda crops: torch.stack([normalize(crop) for crop in crops]))
    ])

    # -------------------- 3. 预测逻辑（保持原始计算方式） --------------------
    image = Image.open(image_path).convert('RGB')
    input_tensor = transform(image).unsqueeze(0).to(device)  # [1, 10, C, H, W]

    model.eval()
    with torch.no_grad():
        bs, n_crops, c, h, w = input_tensor.size()
        varInput = input_tensor.view(-1, c, h, w)  # 原始代码使用Variable，PyTorch新版已整合

        # 保持原始前向传播逻辑
        out = model(varInput)
        outMean = out.view(bs, n_crops, -1).mean(1)  # 十裁剪平均

        raw_output = outMean.cpu().numpy().flatten()  # 直接使用原始输出

        # 返回原始logits（未经sigmoid的值）
        return {name: float(logit) for name, logit in zip(CLASS_NAMES, raw_output)}


# 使用示例
if __name__ == '__main__':
    result = predict_single_image(
        image_path="/ai/cunchu/jingsai_data/resnet_data/Chest_XRay/test/Atelectasis/00000030_000.png",
        pathModel="/ai/cunchu/jingsai_data/densenet_model_weight/best_model_weight.pth.tar"
    )

    print("预测概率：")
    for name, prob in result.items():
        print(f"{name}: {prob:.4f}")