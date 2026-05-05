import os
import numpy as np
import torch
import torch.nn as nn
import torchvision

class DenseNet121(nn.Module):

    def __init__(self, classCount,  local_weight_path):
        """
        Args:
            classCount (int): 分类任务的类别数量（如 ChestX-ray14 是 14）
            isTrained (bool): 是否使用 ImageNet 预训练权重
            local_weight_path (str): 本地权重文件路径（.pth 文件），默认为 None
        """
        super(DenseNet121, self).__init__()

        # 创建原始模型结构
        self.densenet121 = torchvision.models.densenet121(pretrained=False)

        kernelCount = self.densenet121.classifier.in_features

        # 替换最后的分类层
        self.densenet121.classifier = nn.Sequential(
            nn.Linear(kernelCount, classCount),
            nn.Sigmoid()
        )

        # # 如果启用预训练且提供了本地权重路径，则加载权重
        # if isTrained and local_weight_path and os.path.isfile(local_weight_path):
        #     print(f"Loading pretrained weights from: {local_weight_path}")
        checkpoint = torch.load(local_weight_path)

        # 如果是完整模型保存的 state_dict
        if 'state_dict' in checkpoint:
            state_dict = checkpoint['state_dict']
            # # 去掉 module. 前缀
            state_dict = {k.replace('module.', ''): v for k, v in state_dict.items()}
        else:
            state_dict = checkpoint

        # 获取当前模型的 state_dict
        model_dict = self.densenet121.state_dict()

        # 过滤掉不匹配的键
        filtered_state_dict = {
            k: v for k, v in state_dict.items()
            if k in model_dict and model_dict[k].shape == v.shape
        }

        # 更新模型字典
        model_dict.update(filtered_state_dict)

        # 加载回模型
        self.densenet121.load_state_dict(model_dict)

    def forward(self, x):
        return self.densenet121(x)




