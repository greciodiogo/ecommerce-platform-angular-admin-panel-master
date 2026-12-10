import { Component } from '@angular/core';
import { FormControl } from '@angular/forms';
import { FileInput } from 'ngx-custom-material-file-input';

@Component({
  selector: 'app-new-product-photos-input',
  templateUrl: './new-product-photos-input.component.html',
  styleUrls: ['./new-product-photos-input.component.scss'],
})
export class NewProductPhotosInputComponent {
  photosToSave = new FormControl<FileInput>(new FileInput([]), {
    nonNullable: true,
  });
  photosToDisplay: { name: string; data: string }[] = [];

  constructor() {}

  updatePhotosToDisplay() {
    this.photosToDisplay = [];
    for (const file of this.photosToSave.value.files) {
      this.photosToDisplay.push({
        name: file.name,
        data: URL.createObjectURL(file),
      });
    }
  }

  /** Ficheiros vindos da dropzone: juntam-se aos que já estavam escolhidos. */
  addFiles(files: File[]) {
    const current = this.photosToSave.value.files.filter((f) => !files.some((n) => n.name === f.name));
    this.photosToSave.setValue(new FileInput([...current, ...files]));
    this.updatePhotosToDisplay();
  }

  removePhoto(name: string) {
    this.photosToSave.setValue(
      new FileInput(
        this.photosToSave.value.files.filter((file) => file.name !== name),
      ),
    );
    this.photosToDisplay = this.photosToDisplay.filter(
      (photo) => photo.name !== name,
    );
  }
}
