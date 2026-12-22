/*
 * Copyright (c) 2024. Devtron Inc.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { MouseEvent, useEffect, useRef, useState } from 'react'

import {
    Button,
    ButtonVariantType,
    ComponentSizeType,
    Icon,
    OptionType,
    SearchBar,
} from '@devtron-labs/devtron-fe-common-lib'

import ClearIcon from '@Icons/ic-error.svg?react'

import { ApplicationsListProps } from './types'

/**
 * Applications in the header menu. Works like the earlier app selector: a click picks or unpicks an app right away.
 */
export const ApplicationsList = ({
    appListOptions,
    selectedAppList,
    selectedAppCount,
    totalAppCount,
    onChange,
    canSaveSelection,
    onSaveSelection,
    closePopover,
    scrollableRef,
}: ApplicationsListProps) => {
    const [searchText, setSearchText] = useState('')
    const searchInputRef = useRef<HTMLInputElement>(null)

    // The popover focuses itself when it opens, so the search box takes the focus after that
    useEffect(() => {
        searchInputRef.current?.focus()
    }, [])

    const selectedAppIds = new Set(selectedAppList.map(({ value }) => value))
    const searchKey = searchText.trim().toLowerCase()
    const listedApps = searchKey
        ? appListOptions.filter(({ label }) => label.toLowerCase().includes(searchKey))
        : appListOptions

    // Picked apps hidden by App Status, Project or Tags stay picked
    const getToggleHandler = (app: OptionType) => () =>
        onChange(
            selectedAppIds.has(app.value)
                ? selectedAppList.filter(({ value }) => value !== app.value)
                : [...selectedAppList, app],
        )

    const handleClearSelection = () => onChange([])

    const handleSaveSelection = (e: MouseEvent) => {
        closePopover()
        onSaveSelection(e)
    }

    const renderRow = (app: OptionType) => {
        const isSelected = selectedAppIds.has(app.value)

        return (
            <button
                key={app.value}
                type="button"
                className={`dc__transparent flex dc__content-space dc__gap-8 w-100 px-8 py-6 br-4 dc__align-left dc__visible-hover dc__visible-hover--parent ${isSelected ? 'bcb-1' : 'bg__hover'}`}
                onClick={getToggleHandler(app)}
                aria-pressed={isSelected}
                data-testid="app-group-application-row"
            >
                <span className={`fs-13 lh-20 dc__truncate ${isSelected ? 'cb-5' : 'cn-9'}`}>{app.label}</span>
                <span className={`flex dc__no-shrink ${isSelected ? '' : 'dc__visible-hover--child'}`}>
                    <Icon name="ic-check" color={isSelected ? 'B500' : 'N400'} />
                </span>
            </button>
        )
    }

    const renderEmptyState = () => (
        <span className="fs-13 lh-20 cn-7 px-8 py-6">
            {appListOptions.length ? 'No matching applications' : 'No applications match these filters'}
        </span>
    )

    return (
        <div className="flexbox-col">
            <div className="px-8 pt-8 pb-4">
                <SearchBar
                    inputProps={{ placeholder: 'Search applications', ref: searchInputRef }}
                    handleSearchChange={setSearchText}
                    containerClassName="w-100"
                    dataTestId="app-group-applications-search"
                />
            </div>
            <div className="flex dc__content-space bg__tertiary px-12 py-6">
                <span className="fs-12 fw-6 lh-20 cn-9">
                    Working with {selectedAppCount || totalAppCount}/{totalAppCount} applications
                </span>
                {!!selectedAppCount && (
                    <button
                        type="button"
                        className="dc__transparent flex p-0 cursor"
                        onClick={handleClearSelection}
                        aria-label="Clear selected applications"
                        data-testid="app-group-clear-selection"
                    >
                        <ClearIcon className="icon-dim-16 icon-n4" />
                    </button>
                )}
            </div>
            {/* The popover positions itself only once this scroll container is attached */}
            <div ref={scrollableRef} className="flexbox-col dc__overflow-auto mxh-300 px-8 py-4">
                {listedApps.length ? listedApps.map(renderRow) : renderEmptyState()}
            </div>
            {canSaveSelection && (
                <div className="flex right dc__border-top px-12 py-8">
                    <Button
                        dataTestId="save-selection-as-filter"
                        text="Save selection as filter"
                        variant={ButtonVariantType.text}
                        size={ComponentSizeType.small}
                        onClick={handleSaveSelection}
                    />
                </div>
            )}
        </div>
    )
}
