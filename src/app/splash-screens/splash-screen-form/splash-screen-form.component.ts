import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { SplashScreensService, SplashScreen } from '../splash-screens.service';

@Component({
  selector: 'app-splash-screen-form',
  templateUrl: './splash-screen-form.component.html',
  styleUrls: ['./splash-screen-form.component.scss'],
})
export class SplashScreenFormComponent implements OnInit {
  form: FormGroup;
  isEditMode = false;
  splashScreenId?: number;
  loading = false;
  imageFile?: File;
  imagePreview?: string;
  currentSplashScreen?: SplashScreen;

  constructor(
    private fb: FormBuilder,
    private splashScreensService: SplashScreensService,
    private router: Router,
    private route: ActivatedRoute
  ) {
    this.form = this.fb.group({
      title: ['', [Validators.required, Validators.maxLength(255)]],
      description: [''],
      order: [0, [Validators.required, Validators.min(0)]],
      duration: [3000, [Validators.required, Validators.min(1000), Validators.max(15000)]],
      isActive: [true],
    });
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id && id !== 'new') {
      this.isEditMode = true;
      this.splashScreenId = +id;
      this.loadSplashScreen(this.splashScreenId);
    }
  }

  loadSplashScreen(id: number): void {
    this.loading = true;
    this.splashScreensService.findOne(id).subscribe({
      next: (data) => {
        this.currentSplashScreen = data;
        this.form.patchValue(data);
        if (data.imageUrl) {
          this.imagePreview = this.splashScreensService.getImageUrl(data.imageUrl, data.imageSrc);
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('Erro ao carregar splash screen:', error);
        this.loading = false;
        this.router.navigate(['/splash-screens']);
      },
    });
  }

  error = '';

  /** Ficheiro vindo da dropzone. */
  onDropFiles(files: File[]): void {
    const f = files[0];
    if (!f) return;
    this.imageFile = f;
    const reader = new FileReader();
    reader.onload = (e) => (this.imagePreview = e.target?.result as string);
    reader.readAsDataURL(f);
  }

  invalid(name: string): boolean {
    const c = this.form.get(name)!;
    return c.invalid && (c.touched || c.dirty);
  }

  /** A duração é guardada em milissegundos; no ecrã mostra-se em segundos. */
  get seconds(): number {
    return Number(this.form.value.duration || 0) / 1000;
  }

  setSeconds(v: string) {
    this.form.patchValue({ duration: Math.round(Number(v) * 1000) });
    this.form.markAsDirty();
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.imageFile = input.files[0];
      const reader = new FileReader();
      reader.onload = (e) => {
        this.imagePreview = e.target?.result as string;
      };
      reader.readAsDataURL(this.imageFile);
    }
  }

  /** Desfaz a imagem escolhida (ainda não gravada) e volta à atual; a imagem gravada é obrigatória e troca-se escolhendo outra */
  removeImage(): void {
    this.imageFile = undefined;
    this.imagePreview = this.currentSplashScreen?.imageUrl
      ? this.splashScreensService.getImageUrl(this.currentSplashScreen.imageUrl, this.currentSplashScreen.imageSrc)
      : undefined;
  }

  onSubmit(): void {
    if (this.form.invalid) {
      return;
    }

    if (!this.isEditMode && !this.imageFile) {
      alert('Por favor, adicione uma imagem');
      return;
    }

    this.loading = true;
    const formData = new FormData();

    Object.keys(this.form.value).forEach(key => {
      const value = this.form.value[key];
      if (value !== null && value !== undefined) {
        formData.append(key, value);
      }
    });

    if (this.imageFile) {
      formData.append('image', this.imageFile);
    }

    const request = this.isEditMode
      ? this.splashScreensService.update(this.splashScreenId!, formData)
      : this.splashScreensService.create(formData);

    request.subscribe({
      next: () => {
        this.router.navigate(['/splash-screens']);
      },
      error: (error) => {
        console.error('Erro ao salvar:', error);
        this.loading = false;
        this.error = 'Não foi possível guardar. Verifica os dados e tenta novamente.';
      },
    });
  }

  cancel(): void {
    this.router.navigate(['/splash-screens']);
  }
}
