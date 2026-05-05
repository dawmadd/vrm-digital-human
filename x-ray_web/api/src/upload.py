
import os
from flask import Flask, request, jsonify
from werkzeug.utils import secure_filename
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

# 配置上传文件夹路径
UPLOAD_FOLDER = '../upload/img'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

# 允许的文件扩展名
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif'}

def allowed_file(filename):
    """检查文件扩展名是否符合要求"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


@app.route('/upload', methods=['POST'])
def upload_files():
    # 获取上传类型和用户信息
    upload_type = request.form.get('uploadType')
    user_name = request.form.get('user_name')

    if not user_name:
        return jsonify(success=False, error="缺少 user_name")

    # 创建用户目录
    user_folder = os.path.join(app.config['UPLOAD_FOLDER'], user_name)
    os.makedirs(user_folder, exist_ok=True)

    success_files = []
    error_files = []

    # 单图上传：处理胸片图片
    if upload_type == 'single':
        if 'chestXRayUpload' in request.files:
            file = request.files['chestXRayUpload']
            filename = secure_filename(file.filename)

            if file and allowed_file(filename):
                save_path = os.path.join(user_folder, filename)
                file.save(save_path)
                success_files.append(save_path)
            else:
                error_files.append(filename)
        else:
            return jsonify(success=False, error="未找到胸片图片文件")

    # 批量上传：处理多个胸片图片
    elif upload_type == 'batch':
        if 'batchFiles' in request.files:
            for file in request.files.getlist('batchFiles'):
                filename = secure_filename(file.filename)

                if file and allowed_file(filename):
                    save_path = os.path.join(user_folder, filename)
                    file.save(save_path)
                    success_files.append(save_path)
                else:
                    error_files.append(filename)
        else:
            return jsonify(success=False, error="未找到批量上传的文件")

    # 返回上传结果
    if error_files:
        return jsonify(
            success=False,
            uploaded=success_files,
            errors=error_files
        )
    return jsonify(
        success=True,
        uploaded=success_files
    )


if __name__ == '__main__':
    app.run(debug=True)
