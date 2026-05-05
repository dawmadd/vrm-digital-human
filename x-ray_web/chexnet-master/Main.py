import os
import numpy as np
import time
import matplotlib.pyplot as plt
import sys

from ChexnetTrainer import ChexnetTrainer

#-------------------------------------------------------------------------------- 

def main ():

    # runTrain()
    runTest()

#--------------------------------------------------------------------------------   

def plot(train_process,val_process, Title, Save_Path):
    plt.figure(figsize=(12, 10))
    plt.subplot(2, 1, 1)
    plt.plot(train_process['epoch'], train_process.train_loss_all, 'ro-', label='train loss')
    plt.legend()
    plt.xlabel('epoch')
    plt.ylabel('train-loss')

    plt.subplot(2, 1, 2)
    plt.plot(val_process['epoch'], val_process.val_loss_all, 'bs-', label='val loss')
    plt.legend()
    plt.xlabel('epoch')
    plt.ylabel('val-loss')
    plt.savefig(Save_Path)
    plt.close()  # 防止图像重叠或占用过多内存

def runTrain():
    
    DENSENET121 = 'DENSE-NET-121'

    
    timestampTime = time.strftime("%H%M%S")
    timestampDate = time.strftime("%d%m%Y")
    timestampLaunch = timestampDate + '-' + timestampTime
    
    # 图像地址
    pathDirData = '/ai/cunchu/jingsai_data/images'

    # 指向训练集、验证集和测试集文件的路径。
    # 每个文件应包含成对的数据 [图像路径, 输出向量]
    pathFileTrain = '/ai/cunchu/jingsai_data/labels/train.txt'
    pathFileVal = '/ai/cunchu/jingsai_data/labels/val.txt'
    pathFileTest = '/ai/cunchu/jingsai_data/labels/test.txt'

    # 神经网络参数：网络类型，是否在 ImageNet 上预训练过，
    # 类别数量
    nnArchitecture = DENSENET121
    nnIsTrained = False
    nnClassCount = 14
    
    # 训练设置：批量大小（batch size）、最大训练轮数（epochs）
    trBatchSize = 64
    trMaxEpoch = 10
    
    # 与图像变换相关的参数：下采样后的图像尺寸、裁剪后的图像尺寸
    imgtransResize = 256
    imgtransCrop = 224
        
    pathModel = '/ai/cunchu/jingsai_data/densenet_model_weight/'+'m-' + timestampLaunch + '.pth.tar'
    
    print ('Training NN architecture = ', nnArchitecture)
    train_loss,val_loss = ChexnetTrainer.train(pathDirData, pathFileTrain, pathFileVal, nnArchitecture, nnIsTrained, nnClassCount, trBatchSize, trMaxEpoch, imgtransResize, imgtransCrop, timestampLaunch, None)
    plot(train_loss,val_loss,"Training Loss", "/ai/cunchu/jingsai_data/densenet_plt/densenetVTest2.png")
    print ('Testing the trained model')
    ChexnetTrainer.test(pathDirData, pathFileTest, pathModel, nnArchitecture, nnClassCount, nnIsTrained, trBatchSize, imgtransResize, imgtransCrop, timestampLaunch)

#-------------------------------------------------------------------------------- 

def runTest():
    
    pathDirData = '/ai/cunchu/jingsai_data/images'
    pathFileTest = '/ai/cunchu/jingsai_data/labels/test.txt'
    nnArchitecture = 'DENSE-NET-121'
    nnIsTrained = True
    nnClassCount = 14
    trBatchSize = 8
    imgtransResize = 256
    imgtransCrop = 224
    
    pathModel = '/ai/cunchu/jingsai_data/densenet_model_weight/best_model_weight.pth.tar'
    
    timestampLaunch = ''
    
    ChexnetTrainer.test(pathDirData, pathFileTest, pathModel, nnArchitecture, nnClassCount, nnIsTrained, trBatchSize, imgtransResize, imgtransCrop, timestampLaunch)


if __name__ == '__main__':
    main()





